import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import type { DetailedBlockSpec, DetailedKind, TensorBlock3D } from '~/types/architecture'
import { buildInPlaceDetailedBlock } from '~/engine/InPlaceDetailBuilder'
import {
  buildDetailWithRegistry,
  createDefaultDetailRegistry,
  detailPluginRegistry,
  getDetailBaseSize,
  getDetailPlugin,
  getDetailSlicePortY,
  registerDetailPlugin,
  type DetailBuilderContext,
  type DetailBuilderPlugin,
} from '~/engine/details'

vi.mock('~/engine/textures', () => ({
  createTensorMatrixTexture: () => new THREE.CanvasTexture(document.createElement('canvas')),
  createMiniLabelSprite: (text: string) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial())
    sprite.userData = { aspect: 2.5, text }
    return sprite
  },
  createRecycleLoopBadgeSprite: (text: string) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial())
    sprite.userData = { aspect: 2.0, text }
    return sprite
  },
}))

const ALL_KINDS: DetailedKind[] = [
  'multihead-attn',
  'pair-stack',
  'msa-block',
  'conditioning',
  'atom-dec',
  'confidence-heads',
  'token-features',
  'ref-conformers',
  'single-concat',
  'linear-proj',
  'pair-init',
  'recycle-gate',
  'msa-embed',
  'diffusion-sampler',
  'ipa-structure',
]

function makeBlock(overrides: Partial<TensorBlock3D> = {}): TensorBlock3D {
  return {
    id: 'test-block',
    label: 'Test Block',
    shortLabel: 'Test',
    stageId: 'stage-test',
    category: 'pair',
    shape: '[N, N, 128]',
    dims: ['N', 'N', '128'],
    position: [0, 0, 0],
    size: [4.8, 2.0, 1.8],
    color: '#6366f1',
    matrixStyle: 'pair',
    description: 'Test block description',
    ...overrides,
  }
}

function createSpyContext() {
  const slabs: Array<{ pos: [number, number, number]; label?: string; subKey?: string }> = []
  const bars: Array<{ pos: [number, number, number]; subKey?: string }> = []
  const arrows: Array<{ from: [number, number, number]; to: [number, number, number] }> = []
  const labels: Array<{ text: string; pos: [number, number, number]; subKey?: string }> = []
  const badges: Array<{ text: string; pos: [number, number, number] }> = []

  const ctx: DetailBuilderContext = {
    addSlab(pos, _size, _style, _colorHex, _edgeColor, _opacity, sub) {
      slabs.push({ pos, label: sub?.label, subKey: sub?.subcomponentKey })
      return new THREE.Mesh()
    },
    addBar(pos, _size, _colorHex, _opacity, sub) {
      bars.push({ pos, subKey: sub?.subcomponentKey })
      return new THREE.Mesh()
    },
    addMiniArrow(from, to) {
      arrows.push({ from, to })
    },
    addMiniLabel(text, pos, _accentHex, _scaleMultiplier, subcomponentKey) {
      labels.push({ text, pos, subKey: subcomponentKey })
    },
    addLoopBadge(text, pos) {
      badges.push({ text, pos })
    },
  }

  return { ctx, slabs, bars, arrows, labels, badges }
}

describe('detailPluginRegistry', () => {
  it('registers all 15 built-in detail kinds', () => {
    expect(detailPluginRegistry.size).toBe(15)
    for (const kind of ALL_KINDS) {
      const plugin = getDetailPlugin(kind)
      expect(plugin).toBeDefined()
      expect(plugin?.kind).toBe(kind)
    }
  })

  it('builds every built-in kind without throwing and emits primitives', () => {
    for (const kind of ALL_KINDS) {
      const spy = createSpyContext()
      const spec: DetailedBlockSpec = {
        kind,
        heads: 4,
        dHead: 32,
        normType: 'AdaLN',
        subStages: ['Stage A', 'Stage B', 'Stage C'],
      }
      const block = makeBlock({ detailedSpec: spec })
      buildDetailWithRegistry(spy.ctx, block, spec)

      expect(spy.slabs.length + spy.bars.length).toBeGreaterThan(0)
      expect(spy.arrows.length).toBeGreaterThan(0)
      expect(spy.labels.length).toBeGreaterThan(0)
    }
  })

  it('resolves base size via plugin getBaseSize for multihead-attn and default otherwise', () => {
    const attnBlock = makeBlock({ size: [3.0, 2.5, 1.2] })
    const attnSpec: DetailedBlockSpec = { kind: 'multihead-attn', subStages: [] }
    expect(getDetailBaseSize(attnBlock, attnSpec)).toEqual([6.2, 2.5, 1.8])

    const pairBlock = makeBlock({ size: [3.0, 1.5, 1.2] })
    const pairSpec: DetailedBlockSpec = { kind: 'pair-stack', subStages: [] }
    expect(getDetailBaseSize(pairBlock, pairSpec)).toEqual([4.8, 2.0, 1.8])
  })

  it('resolves slice port Y via plugin getSlicePortY for msa-block and 0 otherwise', () => {
    const msaSpec: DetailedBlockSpec = { kind: 'msa-block', subStages: [] }
    const pairSpec: DetailedBlockSpec = { kind: 'pair-stack', subStages: [] }

    expect(getDetailSlicePortY(msaSpec, 2.5)).toBeCloseTo(0.5, 6)
    expect(getDetailSlicePortY(pairSpec, 2.5)).toBe(0)
  })

  it('supports registering custom plugins in an isolated registry', () => {
    const registry = createDefaultDetailRegistry()
    let builtWithCustom = false

    const customPlugin: DetailBuilderPlugin = {
      kind: 'custom-op',
      build(ctx) {
        builtWithCustom = true
        ctx.addBar([0, 0, 0], [1, 1, 1], 0x22c55e)
      },
      getBaseSize: () => [7.5, 3.0, 2.2],
      getSlicePortY: baseH => -0.25 * baseH,
    }

    registerDetailPlugin(customPlugin, registry)

    const spec = {
      kind: 'custom-op',
      subStages: ['A', 'B'],
    } as unknown as DetailedBlockSpec
    const block = makeBlock({ detailedSpec: spec })

    expect(getDetailBaseSize(block, spec, registry)).toEqual([7.5, 3.0, 2.2])
    expect(getDetailSlicePortY(spec, 4.0, registry)).toBe(-1.0)

    const spy = createSpyContext()
    buildDetailWithRegistry(spy.ctx, block, spec, registry)
    expect(builtWithCustom).toBe(true)
    expect(spy.bars).toHaveLength(1)
    expect(spy.slabs).toHaveLength(0)
  })
})

describe('generic fallback subStages pipeline', () => {
  it('renders spec.subStages left-to-right when no plugin is registered for spec.kind', () => {
    const spy = createSpyContext()
    const spec = {
      kind: 'unregistered-kind',
      subStages: ['Input Norm', 'Projection', 'Gating', 'Output'],
    } as unknown as DetailedBlockSpec
    const block = makeBlock({ detailedSpec: spec })

    buildDetailWithRegistry(spy.ctx, block, spec)

    expect(spy.slabs).toHaveLength(4)
    expect(spy.labels.map(l => l.text)).toEqual(['Input Norm', 'Projection', 'Gating', 'Output'])
    expect(spy.arrows).toHaveLength(5)

    // Strictly left-to-right X ordering
    for (let i = 1; i < spy.slabs.length; i++) {
      expect(spy.slabs[i]!.pos[0]).toBeGreaterThan(spy.slabs[i - 1]!.pos[0])
    }
    expect(spy.arrows[0]!.from[0]).toBeCloseTo(-0.5 * block.size[0], 5)
    expect(spy.arrows[spy.arrows.length - 1]!.to[0]).toBeCloseTo(0.5 * block.size[0], 5)
  })

  it('renders a single fallback slab when subStages is empty', () => {
    const spy = createSpyContext()
    const spec = {
      kind: 'empty-unregistered-kind',
      subStages: [],
    } as unknown as DetailedBlockSpec
    const block = makeBlock({ shortLabel: 'CustomOp', detailedSpec: spec })

    buildDetailWithRegistry(spy.ctx, block, spec)

    expect(spy.slabs).toHaveLength(1)
    expect(spy.labels[0]?.text).toBe('CustomOp')
    expect(spy.arrows).toHaveLength(2)
  })
})

describe('buildInPlaceDetailedBlock', () => {
  it('returns null when block has no detailedSpec', () => {
    const block = makeBlock({ detailedSpec: undefined })
    expect(buildInPlaceDetailedBlock(block, true)).toBeNull()
  })

  it('builds single-slice and multi-slice visuals and disposes cleanly', () => {
    const singleSpec: DetailedBlockSpec = {
      kind: 'multihead-attn',
      heads: 4,
      dHead: 32,
      normType: 'AdaLN',
      subStages: ['AdaLN', 'QKV', 'Softmax', 'Out'],
    }
    const singleBlock = makeBlock({ size: [3.2, 2.2, 1.2], detailedSpec: singleSpec })
    const singleVisual = buildInPlaceDetailedBlock(singleBlock, true)
    expect(singleVisual).not.toBeNull()
    expect(singleVisual!.detailSize).toEqual([6.2, 2.2, 1.8])
    expect(singleVisual!.stackCount).toBe(1)
    expect(singleVisual!.subcomponentHitMeshes.length).toBeGreaterThan(0)
    singleVisual!.dispose()

    const multiSpec: DetailedBlockSpec = {
      kind: 'msa-block',
      subStages: ['Outer Product Mean', 'Pair-Weighted Avg', 'Transition'],
    }
    const multiBlock = makeBlock({
      stackCount: 4,
      detailedSpec: multiSpec,
    })
    const multiVisual = buildInPlaceDetailedBlock(multiBlock, false)
    expect(multiVisual).not.toBeNull()
    expect(multiVisual!.stackCount).toBe(4)
    expect(multiVisual!.stackHitMeshes).toHaveLength(4)
    multiVisual!.setStackMulti(true)
    expect(multiVisual!.isStackMulti).toBe(true)
    multiVisual!.update(0.016, true)
    multiVisual!.dispose()
  })

  it('builds a visual using the generic fallback for an unregistered kind', () => {
    const unknownSpec = {
      kind: 'future-layer',
      subStages: ['Norm', 'Mix', 'Proj'],
    } as unknown as DetailedBlockSpec
    const block = makeBlock({ detailedSpec: unknownSpec })
    const visual = buildInPlaceDetailedBlock(block, true)
    expect(visual).not.toBeNull()
    expect(visual!.subcomponentHitMeshes).toHaveLength(3)
    expect(visual!.miniLabels).toHaveLength(3)
    visual!.dispose()
  })
})
