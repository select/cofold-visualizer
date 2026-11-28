import { describe, expect, it } from 'vitest'
import {
  STAGE_GAP,
  STAGE_HEADER_INSET_Z,
  computeStageLayout,
  layoutStageGrid,
  resolveStageSpecs,
  shiftEdgeControlPoints,
} from '~/engine/stageLayout'
import { openfold3Model } from '~/models/openfold3'
import type { DataFlowEdge, FoldingModelSpec, TensorBlock3D } from '~/types/architecture'

function makeBlock(
  id: string,
  stageId: string,
  position: [number, number, number],
  size: [number, number, number] = [2.6, 3.2, 2.0],
  color = '#3b82f6'
): TensorBlock3D {
  return {
    id,
    label: id,
    shortLabel: id,
    stageId,
    category: 'pair',
    shape: '[N, 128]',
    dims: ['N', '128'],
    position,
    size,
    color,
    matrixStyle: 'pair',
    description: `${id} description`,
  }
}

function makeSyntheticModel(): FoldingModelSpec {
  const blocks: TensorBlock3D[] = [
    makeBlock('b-in-1', 'stage-alpha', [0, 0, 0], [2.4, 3.0, 2.0], '#3b82f6'),
    makeBlock('b-in-2', 'stage-alpha', [4.2, 0, 0], [2.4, 3.0, 2.0], '#3b82f6'),
    makeBlock('b-mid-1', 'stage-beta', [0, 2.2, 0], [3.0, 2.8, 2.2], '#9333ea'),
    makeBlock('b-mid-2', 'stage-beta', [0, -2.2, 0], [3.0, 2.8, 2.2], '#9333ea'),
    makeBlock('b-out-1', 'stage-gamma', [0, 0, 1.2], [2.8, 3.2, 3.4], '#16a34a'),
  ]

  const edges: DataFlowEdge[] = [
    {
      id: 'e-intra-alpha',
      from: 'b-in-1',
      to: 'b-in-2',
      kind: 'forward',
      controlPoints: [[2.1, 0.5, 0]],
    },
    {
      id: 'e-cross-alpha-gamma',
      from: 'b-in-2',
      to: 'b-out-1',
      kind: 'forward',
      controlPoints: [
        [4.2, 1.0, 0],
        [2.1, 1.0, 0],
      ],
    },
  ]

  return {
    id: 'synthetic-model',
    name: 'Synthetic Model',
    shortName: 'SYN',
    version: 'v0.1',
    status: 'available',
    tagline: 'Synthetic test model',
    description: 'Synthetic test model for stageLayout',
    repoUrl: 'https://example.com',
    paperUrl: 'https://example.com',
    tags: [],
    stats: [],
    blocks,
    edges,
    steps: [],
  }
}

describe('stageLayout', () => {
  it('aligns every plate to the shared front-Z baseline and header inset', () => {
    const of3Layout = computeStageLayout({ model: openfold3Model })
    expect(of3Layout.plates).toHaveLength(8)

    for (const plate of of3Layout.plates) {
      expect(plate.zFront).toBeCloseTo(of3Layout.frontZ, 6)
      expect(plate.cz + plate.depth / 2).toBeCloseTo(of3Layout.frontZ, 6)
      expect(plate.headerZ).toBeCloseTo(of3Layout.frontZ - STAGE_HEADER_INSET_Z, 6)
    }

    const synModel = makeSyntheticModel()
    const synLayout = computeStageLayout({ model: synModel })
    for (const plate of synLayout.plates) {
      expect(plate.zFront).toBeCloseTo(synLayout.frontZ, 6)
      expect(plate.cz + plate.depth / 2).toBeCloseTo(synLayout.frontZ, 6)
      expect(plate.headerZ).toBeCloseTo(synLayout.frontZ - STAGE_HEADER_INSET_Z, 6)
    }
  })

  it('maintains exact uniform STAGE_GAP and zero overlap between adjacent plates', () => {
    const baseline = computeStageLayout({ model: openfold3Model })
    for (let i = 0; i < baseline.plates.length - 1; i++) {
      const curr = baseline.plates[i]!
      const next = baseline.plates[i + 1]!
      expect(next.xMin - curr.xMax).toBeCloseTo(STAGE_GAP, 6)
      expect(next.xMin).toBeGreaterThan(curr.xMax)
    }

    const activeSizes = new Map<string, [number, number, number]>([
      ['input-features', [10.0, 5.2, 3.0]],
      ['msa-stack', [11.5, 5.0, 2.8]],
      ['pairformer-pair', [14.0, 5.4, 3.2]],
      ['confidence-outputs', [11.0, 4.8, 2.6]],
    ])
    const expanded = computeStageLayout({
      model: openfold3Model,
      activeSizes,
      expandedBlockIds: new Set(activeSizes.keys()),
    })

    for (let i = 0; i < expanded.plates.length - 1; i++) {
      const curr = expanded.plates[i]!
      const next = expanded.plates[i + 1]!
      expect(next.xMin - curr.xMax).toBeCloseTo(STAGE_GAP, 6)
      expect(next.xMin).toBeGreaterThan(curr.xMax)
    }
  })

  it('strictly contains all blocks within their stage plate bounds in X and Z', () => {
    const activeSizes = new Map<string, [number, number, number]>([
      ['diffusion-conditioning', [12.0, 4.8, 3.6]],
      ['pairformer-single', [12.5, 4.6, 2.8]],
    ])
    const layout = computeStageLayout({
      model: openfold3Model,
      activeSizes,
      expandedBlockIds: new Set(activeSizes.keys()),
    })

    const blockById = new Map(openfold3Model.blocks.map(b => [b.id, b]))
    for (const plate of layout.plates) {
      for (const blockId of plate.blockIds) {
        const block = blockById.get(blockId)!
        const pos = layout.blockPositions.get(blockId)!
        const [sx, , sz] = activeSizes.get(blockId) ?? block.size
        expect(pos[0] - sx / 2).toBeGreaterThanOrEqual(plate.xMin - 1e-6)
        expect(pos[0] + sx / 2).toBeLessThanOrEqual(plate.xMax + 1e-6)
        expect(pos[2] - sz / 2).toBeGreaterThanOrEqual(plate.zBack - 1e-6)
        expect(pos[2] + sz / 2).toBeLessThanOrEqual(plate.zFront + 1e-6)
      }
    }
  })

  it('reflows Pairformer, Diffusion Conditioning, and Denoised Coords cleanly on simultaneous expand', () => {
    const baseline = computeStageLayout({ model: openfold3Model })
    const basePfPlate = baseline.platesById.get('pairformer')!
    const baseExtIn = baseline.platesById.get('external-inputs')!
    const baseExtOut = baseline.platesById.get('external-outputs')!
    const baseExtCif = baseline.platesById.get('external-output-cif')!

    const activeSizes = new Map<string, [number, number, number]>([
      ['pairformer-pair', [14.0, 5.2, 2.8]],
      ['diffusion-conditioning', [12.0, 4.8, 2.8]],
      ['denoised-coords', [12.0, 5.2, 3.8]],
    ])
    const expanded = computeStageLayout({
      model: openfold3Model,
      activeSizes,
      expandedBlockIds: new Set(activeSizes.keys()),
    })

    const expPfPlate = expanded.platesById.get('pairformer')!
    const expEdmPlate = expanded.platesById.get('edm-diffusion')!
    const expExtIn = expanded.platesById.get('external-inputs')!
    const expExtOut = expanded.platesById.get('external-outputs')!
    const expExtCif = expanded.platesById.get('external-output-cif')!

    expect(expPfPlate.width).toBeGreaterThan(basePfPlate.width)
    expect(expEdmPlate.xMin - expPfPlate.xMax).toBeCloseTo(STAGE_GAP, 6)

    const pfPairPos = expanded.blockPositions.get('pairformer-pair')!
    const pfSinglePos = expanded.blockPositions.get('pairformer-single')!
    const pfPairSize = activeSizes.get('pairformer-pair')!
    const pfSingleSize = openfold3Model.blocks.find(b => b.id === 'pairformer-single')!.size
    const yGap = Math.abs(pfSinglePos[1] - pfPairPos[1]) - (pfPairSize[1] + pfSingleSize[1]) / 2
    expect(yGap).toBeGreaterThanOrEqual(1.39)

    expect(expExtIn.cx).toBeLessThan(baseExtIn.cx)
    expect(expExtOut.cx).toBeGreaterThan(baseExtOut.cx)
    expect(expExtCif.cx).toBeGreaterThan(baseExtCif.cx)

    for (let i = 0; i < expanded.plates.length - 1; i++) {
      expect(expanded.plates[i + 1]!.xMin - expanded.plates[i]!.xMax).toBeCloseTo(STAGE_GAP, 6)
    }
    for (const plate of expanded.plates) {
      expect(plate.zFront).toBeCloseTo(expanded.frontZ, 6)
    }
  })

  it('pins the anchor block world X while shifting left stages left and right stages right', () => {
    const baseline = computeStageLayout({ model: openfold3Model })
    const baselineX = baseline.blockPositions.get('pairformer-pair')![0]

    const activeSizes = new Map<string, [number, number, number]>([
      ['pairformer-pair', [14.0, 5.2, 2.8]],
    ])
    const anchored = computeStageLayout({
      model: openfold3Model,
      activeSizes,
      expandedBlockIds: new Set(['pairformer-pair']),
      anchor: { blockId: 'pairformer-pair', worldX: baselineX },
    })

    expect(anchored.blockPositions.get('pairformer-pair')![0]).toBeCloseTo(baselineX, 6)
    expect(anchored.platesById.get('templates-msa')!.cx).toBeLessThan(
      baseline.platesById.get('templates-msa')!.cx
    )
    expect(anchored.platesById.get('external-inputs')!.cx).toBeLessThan(
      baseline.platesById.get('external-inputs')!.cx
    )
    expect(anchored.platesById.get('edm-diffusion')!.cx).toBeGreaterThan(
      baseline.platesById.get('edm-diffusion')!.cx
    )
    expect(anchored.platesById.get('external-output-cif')!.cx).toBeGreaterThan(
      baseline.platesById.get('external-output-cif')!.cx
    )
  })

  it('auto-derives stage plates for synthetic stage-local models without stages metadata', () => {
    const model = makeSyntheticModel()
    const specs = resolveStageSpecs(model)
    expect(specs.map(s => s.id)).toEqual(['stage-alpha', 'stage-beta', 'stage-gamma'])

    const layout = computeStageLayout({ model, centerX: 0 })
    expect(layout.plates).toHaveLength(3)
    expect(layout.plates[0]!.blockIds).toEqual(['b-in-1', 'b-in-2'])
    expect(layout.plates[1]!.blockIds).toEqual(['b-mid-1', 'b-mid-2'])
    expect(layout.plates[2]!.blockIds).toEqual(['b-out-1'])

    for (let i = 0; i < layout.plates.length - 1; i++) {
      expect(layout.plates[i + 1]!.xMin - layout.plates[i]!.xMax).toBeCloseTo(STAGE_GAP, 6)
    }
    for (const plate of layout.plates) {
      expect(plate.zFront).toBeCloseTo(layout.frontZ, 6)
    }

    const grid = layoutStageGrid([
      { id: 'a', col: 0, row: 0, size: [2, 2, 2] },
      { id: 'b', col: 0, row: 1, size: [2, 2, 2] },
      { id: 'c', col: 1, row: 0, size: [4, 2, 2] },
    ])
    expect(grid.get('a')![0]).toBeCloseTo(1, 6)
    expect(grid.get('b')![0]).toBeCloseTo(1, 6)
    expect(grid.get('c')![0]).toBeGreaterThan(grid.get('a')![0])
    expect(grid.get('a')![1]).toBeGreaterThan(grid.get('b')![1])
  })

  it('shifts intra-stage and cross-stage edge controlPoints proportionally', () => {
    const model = makeSyntheticModel()
    const layout = computeStageLayout({ model, centerX: 0 })

    const alphaShift = layout.platesById.get('stage-alpha')!.stageShiftX
    const gammaShift = layout.platesById.get('stage-gamma')!.stageShiftX

    const intraCp = layout.edgeControlPoints.get('e-intra-alpha')!
    expect(intraCp[0]![0]).toBeCloseTo(2.1 + alphaShift, 6)

    const customEdges: DataFlowEdge[] = [
      {
        id: 'e-custom',
        from: 'b-in-1',
        to: 'b-out-1',
        kind: 'forward',
        controlPoints: [
          [0, 1, 0],
          [2, 1, 0],
        ],
      },
    ]
    const rawBlocks: TensorBlock3D[] = [
      makeBlock('b-in-1', 'stage-alpha', [0, 0, 0]),
      makeBlock('b-out-1', 'stage-gamma', [4, 0, 0]),
    ]
    const movedPositions = new Map<string, [number, number, number]>([
      ['b-in-1', [-10, 0, 0]],
      ['b-out-1', [14, 0, 0]],
    ])
    const shifted = shiftEdgeControlPoints(customEdges, rawBlocks, movedPositions).get('e-custom')!
    expect(shifted[0]![0]).toBeCloseTo(-10, 6)
    expect(shifted[1]![0]).toBeCloseTo(2 + (-10 + 10) / 2, 6)

    const crossCp = layout.edgeControlPoints.get('e-cross-alpha-gamma')!
    expect(crossCp).toHaveLength(2)
    expect(alphaShift).not.toBeCloseTo(gammaShift, 3)
  })

  it('keeps frontZ compact and encloses backward-growing multi-stack blocks via activeZBounds', () => {
    const baseline = computeStageLayout({ model: openfold3Model })
    const pfBlock = openfold3Model.blocks.find(b => b.id === 'pairformer-single')!
    const totalD = 47.75
    const activeSizes = new Map<string, [number, number, number]>([
      ['pairformer-single', [6.2, 3.6, totalD]],
    ])
    const activeZBounds = new Map<string, [number, number]>([
      ['pairformer-single', [pfBlock.size[2] / 2 - totalD, pfBlock.size[2] / 2]],
    ])

    const expanded = computeStageLayout({
      model: openfold3Model,
      activeSizes,
      activeZBounds,
      expandedBlockIds: new Set(['pairformer-single']),
    })

    // Front Z should remain unchanged (no forward push into other plates)
    expect(expanded.frontZ).toBeCloseTo(baseline.frontZ, 6)

    // Pairformer plate should extend backward to enclose the full 48x stack
    const pfPlate = expanded.platesById.get('pairformer')!
    const pfPos = expanded.blockPositions.get('pairformer-single')!
    expect(pfPos[2] + pfBlock.size[2] / 2 - totalD).toBeGreaterThanOrEqual(pfPlate.zBack - 1e-6)
    expect(pfPos[2] + pfBlock.size[2] / 2).toBeLessThanOrEqual(pfPlate.zFront + 1e-6)

    // Adjacent plates remain unaffected in depth
    expect(expanded.platesById.get('edm-diffusion')!.depth).toBeCloseTo(
      baseline.platesById.get('edm-diffusion')!.depth,
      6
    )
  })

  it('prevents pairwise 3D AABB overlaps when expanding all OpenFold3 blocks simultaneously', () => {
    const activeSizes = new Map<string, [number, number, number]>()
    for (const b of openfold3Model.blocks) {
      activeSizes.set(b.id, [Math.max(b.size[0] + 4.0, 7.5), b.size[1] + 1.2, b.size[2] + 0.8])
    }
    const layout = computeStageLayout({
      model: openfold3Model,
      activeSizes,
      expandedBlockIds: new Set(openfold3Model.blocks.map(b => b.id)),
    })

    for (let i = 0; i < openfold3Model.blocks.length; i++) {
      for (let j = i + 1; j < openfold3Model.blocks.length; j++) {
        const a = openfold3Model.blocks[i]!
        const b = openfold3Model.blocks[j]!
        const pa = layout.blockPositions.get(a.id)!
        const pb = layout.blockPositions.get(b.id)!
        const sa = activeSizes.get(a.id)!
        const sb = activeSizes.get(b.id)!

        const overlapX = Math.abs(pa[0] - pb[0]) < (sa[0] + sb[0]) / 2 - 1e-4
        const overlapY = Math.abs(pa[1] - pb[1]) < (sa[1] + sb[1]) / 2 - 1e-4
        const overlapZ = Math.abs(pa[2] - pb[2]) < (sa[2] + sb[2]) / 2 - 1e-4
        expect(overlapX && overlapY && overlapZ).toBe(false)
      }
    }
  })

  it('dynamically raises frontZ when a block extends forward and restores on collapse', () => {
    const baseline = computeStageLayout({ model: openfold3Model })
    const expanded = computeStageLayout({
      model: openfold3Model,
      activeSizes: new Map([['denoised-coords', [8.0, 4.0, 12.0]]]),
      expandedBlockIds: new Set(['denoised-coords']),
    })
    expect(expanded.frontZ).toBeGreaterThan(baseline.frontZ)
    for (const plate of expanded.plates) {
      expect(plate.zFront).toBeCloseTo(expanded.frontZ, 6)
    }

    const collapsed = computeStageLayout({ model: openfold3Model })
    expect(collapsed.frontZ).toBeCloseTo(baseline.frontZ, 6)
  })

  it('supports StagePlateSpec.blockIds override, empty/single-stage models, and nonexistent anchor fallback', () => {
    const baseModel = makeSyntheticModel()
    const overrideModel: FoldingModelSpec = {
      ...baseModel,
      stages: [
        {
          id: 'custom-one',
          title: 'Custom One',
          kind: 'stage',
          color: 0x3b82f6,
          blockIds: ['b-in-1', 'b-out-1'],
        },
        {
          id: 'custom-two',
          title: 'Custom Two',
          kind: 'stage',
          color: 0x9333ea,
          blockStageIds: ['stage-beta'],
        },
      ],
    }

    const overrideLayout = computeStageLayout({
      model: overrideModel,
      anchor: { blockId: 'nonexistent-block', worldX: 999 },
    })
    expect(overrideLayout.plates[0]!.blockIds).toEqual(['b-in-1', 'b-out-1'])
    expect(overrideLayout.plates[1]!.blockIds).toEqual(['b-mid-1', 'b-mid-2'])
    // Unassigned block (b-in-2) stays at its raw position
    expect(overrideLayout.blockPositions.get('b-in-2')).toEqual([4.2, 0, 0])
    // Nonexistent anchor falls back to centerX = 0
    expect((overrideLayout.totalMinX + overrideLayout.totalMaxX) / 2).toBeCloseTo(0, 6)

    const emptyModel: FoldingModelSpec = { ...baseModel, blocks: [], edges: [] }
    const emptyLayout = computeStageLayout({ model: emptyModel })
    expect(emptyLayout.plates).toHaveLength(0)
    expect(emptyLayout.totalWidth).toBe(0)

    const singleStageModel: FoldingModelSpec = {
      ...baseModel,
      blocks: [makeBlock('only', 'single', [0, 0, 0])],
      edges: [],
    }
    const singleLayout = computeStageLayout({ model: singleStageModel })
    expect(singleLayout.plates).toHaveLength(1)
    expect(singleLayout.plates[0]!.phase).toBeCloseTo(0.5, 6)
  })

  it('interpolates Y shifts in shiftEdgeControlPoints for vertical and cross-stage edges', () => {
    const rawBlocks: TensorBlock3D[] = [
      makeBlock('b-bottom', 'stage-beta', [0, -2, 0]),
      makeBlock('b-top', 'stage-beta', [0, 2, 0]),
      makeBlock('b-right', 'stage-gamma', [6, 0, 0]),
    ]
    const movedPositions = new Map<string, [number, number, number]>([
      ['b-bottom', [-4, -5, 0]],
      ['b-top', [-4, 5, 0]],
      ['b-right', [10, 2, 0]],
    ])
    const edges: DataFlowEdge[] = [
      {
        id: 'e-vertical',
        from: 'b-bottom',
        to: 'b-top',
        kind: 'pair-bias',
        controlPoints: [[0, 0, 1]],
      },
      {
        id: 'e-cross-y',
        from: 'b-top',
        to: 'b-right',
        kind: 'forward',
        controlPoints: [[3, 1, 0]],
      },
    ]

    const shifted = shiftEdgeControlPoints(edges, rawBlocks, movedPositions)
    // Vertical edge (span = 0): avgShiftX = -4, avgShiftY = (-3 + 3) / 2 = 0
    expect(shifted.get('e-vertical')![0]).toEqual([-4, 0, 1])
    // Cross edge at t = 0.5: fromShiftY = +3, toShiftY = +2 -> shiftY = +2.5
    expect(shifted.get('e-cross-y')![0]).toEqual([3 + (-4 + 4) / 2, 1 + 2.5, 0])
  })
})
