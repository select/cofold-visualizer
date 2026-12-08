import * as THREE from 'three'
import type { DataFlowEdge } from '~/types/architecture'

export interface EdgeRoutingBlockBounds {
  position: [number, number, number]
  size: [number, number, number]
  /** Optional override for the right face X (e.g., stacked blocks with visual depth/padding). */
  rightFaceX?: number
}

export interface EdgePortOffsets {
  startDy: number
  endDy: number
}

export interface ExternalPortConnection {
  id: string
  blockId: string
  direction: 'in' | 'out'
  /** World Y of the external peer used to order ports without crossing. */
  peerY: number
  peerX?: number
  peerZ?: number
}

export const DEFAULT_PORT_SPACING = 1.05
export const MAX_PORT_SPREAD_RATIO = 0.74
export const PORT_FACE_MARGIN = 0.28
export const DEFAULT_BEZIER_HANDLE_FRAC = 0.45
export const HORIZONTAL_ROUTING_MIN_DX = 0.8

type PortEntry =
  | { kind: 'edge'; edge: DataFlowEdge }
  | { kind: 'external'; ext: ExternalPortConnection }

export function computeEdgePortOffsets(
  edges: DataFlowEdge[],
  blockBounds: ReadonlyMap<string, EdgeRoutingBlockBounds>,
  externalConnections: ExternalPortConnection[] = []
): Map<string, EdgePortOffsets> {
  const result = new Map<string, EdgePortOffsets>()
  for (const edge of edges) {
    result.set(edge.id, { startDy: 0, endDy: 0 })
  }
  for (const ext of externalConnections) {
    result.set(ext.id, { startDy: 0, endDy: 0 })
  }

  const outgoingByBlock = new Map<string, PortEntry[]>()
  const incomingByBlock = new Map<string, PortEntry[]>()
  for (const edge of edges) {
    if (edge.kind === 'pair-bias') continue

    if (!edge.skipSourcePort) {
      const outList = outgoingByBlock.get(edge.from) ?? []
      outList.push({ kind: 'edge', edge })
      outgoingByBlock.set(edge.from, outList)
    }

    if (!edge.skipTargetPort) {
      const inList = incomingByBlock.get(edge.to) ?? []
      inList.push({ kind: 'edge', edge })
      incomingByBlock.set(edge.to, inList)
    }
  }
  for (const ext of externalConnections) {
    const map = ext.direction === 'out' ? outgoingByBlock : incomingByBlock
    const list = map.get(ext.blockId) ?? []
    list.push({ kind: 'external', ext })
    map.set(ext.blockId, list)
  }

  const assignOffsets = (list: PortEntry[], blockId: string, isOutgoing: boolean): void => {
    if (list.length <= 1) return
    const bounds = blockBounds.get(blockId)
    if (!bounds) return

    const getId = (entry: PortEntry): string =>
      entry.kind === 'edge' ? entry.edge.id : entry.ext.id

    const getSortTuple = (entry: PortEntry): [number, number, number] => {
      if (entry.kind === 'external') {
        const px = entry.ext.peerX ?? bounds.position[0]
        const pz = entry.ext.peerZ ?? bounds.position[2]
        return [entry.ext.peerY, isOutgoing ? -px : px, pz]
      }
      const edge = entry.edge
      if (isOutgoing) {
        const target = blockBounds.get(edge.to)
        const tx = target?.position[0] ?? 0
        const ty = target?.position[1] ?? 0
        const tz = target?.position[2] ?? 0
        if (edge.portPriority === 'top' || edge.kind === 'recycle') return [Infinity, -tx, tz]
        if (edge.portPriority === 'bottom') return [-Infinity, -tx, tz]
        return [ty, -tx, tz]
      }
      const source = blockBounds.get(edge.from)
      const sx = source?.position[0] ?? 0
      const sy = source?.position[1] ?? 0
      const sz = source?.position[2] ?? 0
      if (edge.portPriority === 'top') return [Infinity, sx, sz]
      if (edge.portPriority === 'bottom') return [-Infinity, sx, sz]
      return [sy, sx, sz]
    }

    const sorted = [...list].sort((a, b) => {
      const ka = getSortTuple(a)
      const kb = getSortTuple(b)
      if (kb[0] !== ka[0]) return kb[0] - ka[0]
      if (kb[1] !== ka[1]) return kb[1] - ka[1]
      if (kb[2] !== ka[2]) return kb[2] - ka[2]
      return getId(a).localeCompare(getId(b))
    })

    const sy = bounds.size[1]
    const maxSpread = Math.min(Math.max(0, sy - 2 * PORT_FACE_MARGIN), sy * MAX_PORT_SPREAD_RATIO)
    const spread = Math.min(maxSpread, (sorted.length - 1) * DEFAULT_PORT_SPACING)
    for (let i = 0; i < sorted.length; i++) {
      const dy = (0.5 - i / (sorted.length - 1)) * spread
      const entry = result.get(getId(sorted[i]!))!
      if (isOutgoing) {
        entry.startDy = dy
      } else {
        entry.endDy = dy
      }
    }
  }

  for (const [blockId, list] of outgoingByBlock) {
    assignOffsets(list, blockId, true)
  }
  for (const [blockId, list] of incomingByBlock) {
    assignOffsets(list, blockId, false)
  }

  return result
}

export function buildMonotonicBezierCurve(
  start: THREE.Vector3,
  end: THREE.Vector3,
  axis: 'x' | 'y' = 'x',
  handleFrac = DEFAULT_BEZIER_HANDLE_FRAC
): THREE.CubicBezierCurve3 {
  const h = Math.max(0.05, Math.min(0.5, handleFrac))
  if (axis === 'y') {
    const handleY = (end.y - start.y) * h
    return new THREE.CubicBezierCurve3(
      start.clone(),
      new THREE.Vector3(start.x, start.y + handleY, start.z),
      new THREE.Vector3(end.x, end.y - handleY, end.z),
      end.clone()
    )
  }

  const handleX = (end.x - start.x) * h
  return new THREE.CubicBezierCurve3(
    start.clone(),
    new THREE.Vector3(start.x + handleX, start.y, start.z),
    new THREE.Vector3(end.x - handleX, end.y, end.z),
    end.clone()
  )
}

export function anchorToBlockFace(
  block: EdgeRoutingBlockBounds,
  targetPos: THREE.Vector3
): THREE.Vector3 {
  const center = new THREE.Vector3(block.position[0], block.position[1], block.position[2])
  const [sx, sy, sz] = block.size
  const dir = targetPos.clone().sub(center)
  if (dir.lengthSq() < 1e-6) return center

  const tx = Math.abs(dir.x) > 1e-5 ? sx / 2 / Math.abs(dir.x) : Infinity
  const ty = Math.abs(dir.y) > 1e-5 ? sy / 2 / Math.abs(dir.y) : Infinity
  const tz = Math.abs(dir.z) > 1e-5 ? sz / 2 / Math.abs(dir.z) : Infinity
  const t = Math.min(tx, ty, tz, 1)
  return center.addScaledVector(dir, t)
}

function buildMonotonicHermitePath(points: THREE.Vector3[]): THREE.CurvePath<THREE.Vector3> {
  const n = points.length - 1
  const deltasY: number[] = []
  for (let i = 0; i < n; i++) {
    deltasY.push(points[i + 1]!.y - points[i]!.y)
  }

  const slopesY = Array.from({ length: n + 1 }, () => 0)
  slopesY[0] = deltasY[0]!
  slopesY[n] = deltasY[n - 1]!
  for (let i = 1; i < n; i++) {
    const d0 = deltasY[i - 1]!
    const d1 = deltasY[i]!
    slopesY[i] = d0 * d1 <= 0 ? 0 : (d0 + d1) / 2
  }

  // Fritsch-Carlson clamping ensures strict Y monotonicity on every cubic segment.
  for (let i = 0; i < n; i++) {
    const d = deltasY[i]!
    if (Math.abs(d) < 1e-9) {
      slopesY[i] = 0
      slopesY[i + 1] = 0
    } else {
      const alpha = slopesY[i]! / d
      const beta = slopesY[i + 1]! / d
      const sq = alpha * alpha + beta * beta
      if (sq > 9) {
        const tau = 3 / Math.sqrt(sq)
        slopesY[i] = tau * alpha * d
        slopesY[i + 1] = tau * beta * d
      }
    }
  }

  const slopesX = Array.from({ length: n + 1 }, () => 0)
  const slopesZ = Array.from({ length: n + 1 }, () => 0)
  slopesX[0] = points[1]!.x - points[0]!.x
  slopesZ[0] = points[1]!.z - points[0]!.z
  slopesX[n] = points[n]!.x - points[n - 1]!.x
  slopesZ[n] = points[n]!.z - points[n - 1]!.z
  for (let i = 1; i < n; i++) {
    slopesX[i] = (points[i + 1]!.x - points[i - 1]!.x) / 2
    slopesZ[i] = (points[i + 1]!.z - points[i - 1]!.z) / 2
  }

  const path = new THREE.CurvePath<THREE.Vector3>()
  for (let i = 0; i < n; i++) {
    const p0 = points[i]!
    const p1 = points[i + 1]!
    const c1 = new THREE.Vector3(
      p0.x + slopesX[i]! / 3,
      p0.y + slopesY[i]! / 3,
      p0.z + slopesZ[i]! / 3
    )
    const c2 = new THREE.Vector3(
      p1.x - slopesX[i + 1]! / 3,
      p1.y - slopesY[i + 1]! / 3,
      p1.z - slopesZ[i + 1]! / 3
    )
    path.add(new THREE.CubicBezierCurve3(p0.clone(), c1, c2, p1.clone()))
  }

  return path
}

export function buildMonotonicEdgeCurve(
  _edge: DataFlowEdge,
  fromBlock: EdgeRoutingBlockBounds,
  toBlock: EdgeRoutingBlockBounds,
  ports: EdgePortOffsets,
  controlPoints?: [number, number, number][]
): THREE.Curve<THREE.Vector3> {
  const rightCenter = new THREE.Vector3(
    fromBlock.rightFaceX ?? fromBlock.position[0] + fromBlock.size[0] / 2,
    fromBlock.position[1] + ports.startDy,
    fromBlock.position[2]
  )
  const leftCenter = new THREE.Vector3(
    toBlock.position[0] - toBlock.size[0] / 2,
    toBlock.position[1] + ports.endDy,
    toBlock.position[2]
  )

  const useHorizontal = leftCenter.x - rightCenter.x > HORIZONTAL_ROUTING_MIN_DX
  const start = useHorizontal
    ? rightCenter
    : anchorToBlockFace(
        fromBlock,
        new THREE.Vector3(toBlock.position[0], toBlock.position[1], toBlock.position[2])
      )
  const end = useHorizontal
    ? leftCenter
    : anchorToBlockFace(
        toBlock,
        new THREE.Vector3(fromBlock.position[0], fromBlock.position[1], fromBlock.position[2])
      )

  if (controlPoints && controlPoints.length > 0) {
    const minY = Math.min(start.y, end.y)
    const maxY = Math.max(start.y, end.y)
    const goingDown = end.y < start.y
    const points: THREE.Vector3[] = [start.clone()]
    let prevY = start.y
    for (const cp of controlPoints) {
      let y = Math.max(minY, Math.min(maxY, cp[1]))
      y = goingDown ? Math.min(prevY, y) : Math.max(prevY, y)
      prevY = y
      points.push(new THREE.Vector3(cp[0], y, cp[2]))
    }
    points.push(end.clone())
    return buildMonotonicHermitePath(points)
  }

  if (useHorizontal) {
    return buildMonotonicBezierCurve(start, end, 'x')
  }

  const axis = Math.abs(end.y - start.y) > Math.abs(end.x - start.x) ? 'y' : 'x'
  return buildMonotonicBezierCurve(start, end, axis)
}
