import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  buildMonotonicBezierCurve,
  buildMonotonicEdgeCurve,
  computeEdgePortOffsets,
  type EdgeRoutingBlockBounds,
} from '~/engine/edgeRouting'
import { computeStageLayout } from '~/engine/stageLayout'
import { openfold3Model } from '~/models/openfold3'
import type { DataFlowEdge } from '~/types/architecture'

const EPS = 1e-6

function buildLayoutBounds(expandedBlockIds?: Set<string>): {
  bounds: Map<string, EdgeRoutingBlockBounds>
  edgeControlPoints: Map<string, [number, number, number][]>
} {
  const activeSizes = new Map<string, [number, number, number]>()
  if (expandedBlockIds) {
    for (const id of expandedBlockIds) {
      const block = openfold3Model.blocks.find(b => b.id === id)
      if (block) {
        activeSizes.set(id, [block.size[0] + 2.4, block.size[1] + 1.2, block.size[2] + 0.8])
      }
    }
  }

  const layout = computeStageLayout({
    model: openfold3Model,
    expandedBlockIds,
    activeBlockSizes: activeSizes,
  })

  const bounds = new Map<string, EdgeRoutingBlockBounds>()
  for (const block of openfold3Model.blocks) {
    const pos = layout.blockPositions.get(block.id) ?? block.position
    const size = activeSizes.get(block.id) ?? block.size
    bounds.set(block.id, {
      position: pos,
      size,
    })
  }
  return { bounds, edgeControlPoints: layout.edgeControlPoints }
}

function sampleCurvePoints(curve: THREE.Curve<THREE.Vector3>, steps = 100): THREE.Vector3[] {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= steps; i++) {
    pts.push(curve.getPoint(i / steps))
  }
  return pts
}

function evaluateYAtX(curve: THREE.Curve<THREE.Vector3>, targetX: number): number {
  let lo = 0
  let hi = 1
  for (let iter = 0; iter < 40; iter++) {
    const mid = (lo + hi) * 0.5
    const pt = curve.getPoint(mid)
    if (pt.x < targetX) {
      lo = mid
    } else {
      hi = mid
    }
  }
  return curve.getPoint((lo + hi) * 0.5).y
}

describe('edgeRouting', () => {
  describe('buildMonotonicBezierCurve', () => {
    it('is strictly non-increasing in Y when going down (axis = x)', () => {
      const start = new THREE.Vector3(0, 4, 0)
      const end = new THREE.Vector3(10, -2, 1)
      const curve = buildMonotonicBezierCurve(start, end, 'x')
      const pts = sampleCurvePoints(curve)

      for (let i = 0; i < pts.length; i++) {
        expect(pts[i]!.y).toBeLessThanOrEqual(start.y + EPS)
        expect(pts[i]!.y).toBeGreaterThanOrEqual(end.y - EPS)
        if (i > 0) {
          expect(pts[i]!.y).toBeLessThanOrEqual(pts[i - 1]!.y + EPS)
        }
      }
    })

    it('is strictly non-decreasing in Y when going up (axis = x)', () => {
      const start = new THREE.Vector3(0, -1, 0)
      const end = new THREE.Vector3(10, 5, -1)
      const curve = buildMonotonicBezierCurve(start, end, 'x')
      const pts = sampleCurvePoints(curve)

      for (let i = 0; i < pts.length; i++) {
        expect(pts[i]!.y).toBeGreaterThanOrEqual(start.y - EPS)
        expect(pts[i]!.y).toBeLessThanOrEqual(end.y + EPS)
        if (i > 0) {
          expect(pts[i]!.y).toBeGreaterThanOrEqual(pts[i - 1]!.y - EPS)
        }
      }
    })

    it('is perfectly flat in Y when startY === endY', () => {
      const start = new THREE.Vector3(0, -2.6, 0)
      const end = new THREE.Vector3(12, -2.6, 2)
      const curve = buildMonotonicBezierCurve(start, end, 'x')
      const pts = sampleCurvePoints(curve)

      for (const pt of pts) {
        expect(Math.abs(pt.y - start.y)).toBeLessThanOrEqual(EPS)
      }
    })

    it('is strictly monotonic in Y when axis = y for upward and downward steep edges', () => {
      const upCurve = buildMonotonicBezierCurve(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.4, 5, 0),
        'y'
      )
      const upPts = sampleCurvePoints(upCurve)
      for (let i = 1; i < upPts.length; i++) {
        expect(upPts[i]!.y).toBeGreaterThanOrEqual(upPts[i - 1]!.y - EPS)
      }

      const downCurve = buildMonotonicBezierCurve(
        new THREE.Vector3(0, 5, 0),
        new THREE.Vector3(0.4, 0, 0),
        'y'
      )
      const downPts = sampleCurvePoints(downCurve)
      for (let i = 1; i < downPts.length; i++) {
        expect(downPts[i]!.y).toBeLessThanOrEqual(downPts[i - 1]!.y + EPS)
      }
    })

    it('clamps out-of-envelope custom controlPoints to remain monotonic in Y', () => {
      const dummyEdge: DataFlowEdge = {
        id: 'e-custom-clamped',
        from: 'a',
        to: 'b',
        kind: 'forward',
      }
      const fromBlock: EdgeRoutingBlockBounds = {
        position: [0, 2, 0],
        size: [2, 2, 2],
      }
      const toBlock: EdgeRoutingBlockBounds = {
        position: [12, -3, 0],
        size: [2, 2, 2],
      }
      // Out-of-envelope waypoints: cp0.y = +5 (> startY=2), cp1.y = -6 (< endY=-3)
      const curve = buildMonotonicEdgeCurve(
        dummyEdge,
        fromBlock,
        toBlock,
        { startDy: 0, endDy: 0 },
        [
          [4, 5, 0],
          [8, -6, 0],
        ]
      )
      const pts = sampleCurvePoints(curve, 120)
      for (let i = 0; i < pts.length; i++) {
        expect(pts[i]!.y).toBeLessThanOrEqual(2 + EPS)
        expect(pts[i]!.y).toBeGreaterThanOrEqual(-3 - EPS)
        if (i > 0) {
          expect(pts[i]!.y).toBeLessThanOrEqual(pts[i - 1]!.y + EPS)
        }
      }
    })
  })

  describe('OpenFold3 full monotonicity', () => {
    const verifyAllStandardEdgesMonotonic = (expandedBlockIds?: Set<string>) => {
      const { bounds, edgeControlPoints } = buildLayoutBounds(expandedBlockIds)
      const ports = computeEdgePortOffsets(openfold3Model.edges, bounds)

      for (const edge of openfold3Model.edges) {
        if (
          edge.kind === 'recycle' ||
          edge.kind === 'pair-bias' ||
          edge.id === 'e-pf-pair-to-aux'
        ) {
          continue
        }
        const fromBounds = bounds.get(edge.from)
        const toBounds = bounds.get(edge.to)
        expect(fromBounds).toBeDefined()
        expect(toBounds).toBeDefined()

        const curve = buildMonotonicEdgeCurve(
          edge,
          fromBounds!,
          toBounds!,
          ports.get(edge.id)!,
          edgeControlPoints.get(edge.id) ?? edge.controlPoints
        )
        const pts = sampleCurvePoints(curve, 100)
        const startY = pts[0]!.y
        const endY = pts[pts.length - 1]!.y

        if (endY < startY - EPS) {
          for (let i = 1; i < pts.length; i++) {
            expect(pts[i]!.y).toBeLessThanOrEqual(pts[i - 1]!.y + EPS)
          }
        } else if (endY > startY + EPS) {
          for (let i = 1; i < pts.length; i++) {
            expect(pts[i]!.y).toBeGreaterThanOrEqual(pts[i - 1]!.y - EPS)
          }
        } else {
          for (const pt of pts) {
            expect(Math.abs(pt.y - startY)).toBeLessThanOrEqual(EPS)
          }
        }
      }
    }

    it('keeps every standard OpenFold3 edge monotonic in default collapsed layout', () => {
      verifyAllStandardEdgesMonotonic()
    })

    it('keeps every standard OpenFold3 edge monotonic when blocks are expanded', () => {
      verifyAllStandardEdgesMonotonic(new Set(['msa-embedder', 'pairformer-pair']))
    })
  })

  describe('port ordering & non-crossing', () => {
    it('orders trunk-recycle-gate outgoing ports top-to-bottom without crossings', () => {
      const { bounds, edgeControlPoints } = buildLayoutBounds()
      const ports = computeEdgePortOffsets(openfold3Model.edges, bounds)

      const ids = [
        'e-recycle-to-msa-stack',
        'e-recycle-to-pf-single',
        'e-recycle-to-pf-pair',
        'e-recycle-to-template',
      ]
      const dys = ids.map(id => ports.get(id)!.startDy)
      expect(dys[0]!).toBeGreaterThan(dys[1]!)
      expect(dys[1]!).toBeGreaterThan(dys[2]!)
      expect(dys[2]!).toBeGreaterThan(dys[3]!)

      const curves = ids.map(id => {
        const edge = openfold3Model.edges.find(e => e.id === id)!
        return buildMonotonicEdgeCurve(
          edge,
          bounds.get(edge.from)!,
          bounds.get(edge.to)!,
          ports.get(id)!,
          edgeControlPoints.get(id) ?? edge.controlPoints
        )
      })

      const xMin = Math.max(...curves.map(c => c.getPoint(0).x))
      const xMax = Math.min(...curves.map(c => c.getPoint(1).x))
      expect(xMax).toBeGreaterThan(xMin)

      for (let i = 1; i < 20; i++) {
        const x = xMin + ((xMax - xMin) * i) / 20
        const ys = curves.map(c => evaluateYAtX(c, x))
        expect(ys[0]!).toBeGreaterThan(ys[1]!)
        expect(ys[1]!).toBeGreaterThan(ys[2]!)
        expect(ys[2]!).toBeGreaterThan(ys[3]!)
      }
    })

    it('separates msa-stack incoming ports with >= 1.0 gap and zero crossings', () => {
      const { bounds, edgeControlPoints } = buildLayoutBounds()
      const ports = computeEdgePortOffsets(openfold3Model.edges, bounds)

      const embDy = ports.get('e-msa-emb-to-msa-stack')!.endDy
      const recDy = ports.get('e-recycle-to-msa-stack')!.endDy
      expect(embDy - recDy).toBeGreaterThanOrEqual(1.0)

      const embEdge = openfold3Model.edges.find(e => e.id === 'e-msa-emb-to-msa-stack')!
      const recEdge = openfold3Model.edges.find(e => e.id === 'e-recycle-to-msa-stack')!
      const embCurve = buildMonotonicEdgeCurve(
        embEdge,
        bounds.get(embEdge.from)!,
        bounds.get(embEdge.to)!,
        ports.get(embEdge.id)!,
        edgeControlPoints.get(embEdge.id)
      )
      const recCurve = buildMonotonicEdgeCurve(
        recEdge,
        bounds.get(recEdge.from)!,
        bounds.get(recEdge.to)!,
        ports.get(recEdge.id)!,
        edgeControlPoints.get(recEdge.id)
      )

      const xMin = Math.max(embCurve.getPoint(0).x, recCurve.getPoint(0).x)
      const xMax = Math.min(embCurve.getPoint(1).x, recCurve.getPoint(1).x)
      for (let i = 1; i < 20; i++) {
        const x = xMin + ((xMax - xMin) * i) / 20
        expect(evaluateYAtX(embCurve, x)).toBeGreaterThan(evaluateYAtX(recCurve, x))
      }
    })

    it('separates pairformer-pair incoming ports with >= 1.0 gap and zero crossings', () => {
      const { bounds, edgeControlPoints } = buildLayoutBounds()
      const ports = computeEdgePortOffsets(openfold3Model.edges, bounds)

      const ids = ['e-msa-stack-to-pf-pair', 'e-recycle-to-pf-pair', 'e-template-to-pf-pair']
      const dys = ids.map(id => ports.get(id)!.endDy)
      expect(dys[0]! - dys[1]!).toBeGreaterThanOrEqual(1.0)
      expect(dys[1]! - dys[2]!).toBeGreaterThanOrEqual(1.0)

      const curves = ids.map(id => {
        const edge = openfold3Model.edges.find(e => e.id === id)!
        return buildMonotonicEdgeCurve(
          edge,
          bounds.get(edge.from)!,
          bounds.get(edge.to)!,
          ports.get(id)!,
          edgeControlPoints.get(id)
        )
      })

      const xMin = Math.max(...curves.map(c => c.getPoint(0).x))
      const xMax = Math.min(...curves.map(c => c.getPoint(1).x))
      for (let i = 1; i < 20; i++) {
        const x = xMin + ((xMax - xMin) * i) / 20
        const ys = curves.map(c => evaluateYAtX(c, x))
        expect(ys[0]!).toBeGreaterThan(ys[1]!)
        expect(ys[1]!).toBeGreaterThan(ys[2]!)
      }
    })

    it('satisfies global port-order invariant across every block in OpenFold3', () => {
      const { bounds } = buildLayoutBounds()
      const ports = computeEdgePortOffsets(openfold3Model.edges, bounds)

      for (const block of openfold3Model.blocks) {
        const outgoing = openfold3Model.edges.filter(
          e =>
            e.from === block.id &&
            e.kind !== 'pair-bias' &&
            e.kind !== 'recycle' &&
            e.id !== 'e-pf-pair-to-aux'
        )
        for (let i = 0; i < outgoing.length; i++) {
          for (let j = i + 1; j < outgoing.length; j++) {
            const a = outgoing[i]!
            const b = outgoing[j]!
            const ya = bounds.get(a.to)!.position[1]
            const yb = bounds.get(b.to)!.position[1]
            const dya = ports.get(a.id)!.startDy
            const dyb = ports.get(b.id)!.startDy
            if (ya > yb + EPS) expect(dya).toBeGreaterThan(dyb)
            if (yb > ya + EPS) expect(dyb).toBeGreaterThan(dya)
          }
        }

        const incoming = openfold3Model.edges.filter(
          e =>
            e.to === block.id &&
            e.kind !== 'pair-bias' &&
            e.id !== 'e-recycle-arc-single' &&
            e.id !== 'e-recycle-arc-pair' &&
            e.id !== 'e-pf-pair-to-aux' &&
            e.id !== 'e-pf-single-to-atom-enc'
        )
        for (let i = 0; i < incoming.length; i++) {
          for (let j = i + 1; j < incoming.length; j++) {
            const a = incoming[i]!
            const b = incoming[j]!
            const ya = bounds.get(a.from)!.position[1]
            const yb = bounds.get(b.from)!.position[1]
            const dya = ports.get(a.id)!.endDy
            const dyb = ports.get(b.id)!.endDy
            if (ya > yb + EPS) expect(dya).toBeGreaterThan(dyb)
            if (yb > ya + EPS) expect(dyb).toBeGreaterThan(dya)
          }
        }
      }
    })

    it('breaks equal-Y port ties deterministically regardless of input edge array order', () => {
      const bounds = new Map<string, EdgeRoutingBlockBounds>([
        ['src', { position: [0, 0, 0], size: [2, 4, 2] }],
        ['t1', { position: [8, 0, 0], size: [2, 2, 2] }],
        ['t2', { position: [12, 0, 0], size: [2, 2, 2] }],
      ])
      const e1: DataFlowEdge = { id: 'e-1', from: 'src', to: 't1', kind: 'forward' }
      const e2: DataFlowEdge = { id: 'e-2', from: 'src', to: 't2', kind: 'forward' }

      const portsAB = computeEdgePortOffsets([e1, e2], bounds)
      const portsBA = computeEdgePortOffsets([e2, e1], bounds)

      expect(portsAB.get('e-1')!.startDy).toBe(portsBA.get('e-1')!.startDy)
      expect(portsAB.get('e-2')!.startDy).toBe(portsBA.get('e-2')!.startDy)
      // Closer target X ('t1' at x=8 vs 't2' at x=12) gets the upper port
      expect(portsAB.get('e-1')!.startDy).toBeGreaterThan(portsAB.get('e-2')!.startDy)
    })

    it('assigns non-overlapping ports when external input connections share a block face', () => {
      const { bounds } = buildLayoutBounds()
      const msa = bounds.get('msa-embedder')!
      const tpl = bounds.get('template-embedder')!
      const ports = computeEdgePortOffsets(openfold3Model.edges, bounds, [
        {
          id: 'ext-in:msa-embedder',
          blockId: 'msa-embedder',
          direction: 'in',
          peerY: msa.position[1] + 1.9,
        },
        {
          id: 'ext-in:template-embedder',
          blockId: 'template-embedder',
          direction: 'in',
          peerY: tpl.position[1] - 0.35,
        },
      ])

      // MSA external input is above s_input -> upper port on msa-embedder
      expect(ports.get('ext-in:msa-embedder')!.endDy).toBeGreaterThan(
        ports.get('e-s-input-to-msa-emb')!.endDy
      )
      // Recycle comes from above template-embedder -> upper port; external template CIF -> lower port
      expect(ports.get('e-recycle-to-template')!.endDy).toBeGreaterThan(
        ports.get('ext-in:template-embedder')!.endDy
      )
    })

    it('respects declarative portPriority and skipTargetPort metadata on generic edges', () => {
      const bounds = new Map<string, EdgeRoutingBlockBounds>([
        ['low-src', { position: [0, -5, 0], size: [2, 2, 2] }],
        ['mid-src', { position: [0, 0, 0], size: [2, 2, 2] }],
        ['high-src', { position: [0, 5, 0], size: [2, 2, 2] }],
        ['dst', { position: [10, 0, 0], size: [2, 6, 2] }],
      ])
      const edges: DataFlowEdge[] = [
        { id: 'e-top', from: 'low-src', to: 'dst', kind: 'forward', portPriority: 'top' },
        { id: 'e-mid', from: 'mid-src', to: 'dst', kind: 'forward' },
        { id: 'e-bot', from: 'high-src', to: 'dst', kind: 'forward', portPriority: 'bottom' },
        { id: 'e-skip', from: 'high-src', to: 'dst', kind: 'recycle', skipTargetPort: true },
      ]

      const ports = computeEdgePortOffsets(edges, bounds)
      expect(ports.get('e-top')!.endDy).toBeGreaterThan(ports.get('e-mid')!.endDy)
      expect(ports.get('e-mid')!.endDy).toBeGreaterThan(ports.get('e-bot')!.endDy)
      expect(ports.get('e-skip')!.endDy).toBe(0)
    })
  })
})
