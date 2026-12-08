import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { computeStageLayout } from '~/engine/stageLayout'
import { protenixModel } from '~/models/protenix'
import { MODELS, getModelById } from '~/models/registry'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

describe('Protenix architecture specification', () => {
  it('is registered as an available model in the registry', () => {
    expect(MODELS.some(m => m.id === 'protenix')).toBe(true)
    expect(getModelById('protenix')?.status).toBe('available')
    expect(getModelById('protenix')?.repoUrl).toBe('https://github.com/bytedance/Protenix')
  })

  it('defines all 10 walkthrough steps in sequential order with Protenix GitHub codeRefs', () => {
    expect(protenixModel.steps).toHaveLength(10)
    protenixModel.steps.forEach((step, idx) => {
      expect(step.index).toBe(idx)
      expect(step.codeRef?.url).toContain('https://github.com/bytedance/Protenix/blob/main/')
      expect(step.codeRef?.snippet?.length).toBeGreaterThan(0)
    })
  })

  it('has valid focusBlockIds and highlightEdgeIds on every walkthrough step', () => {
    const blockIds = new Set(protenixModel.blocks.map(b => b.id))
    const edgeIds = new Set(protenixModel.edges.map(e => e.id))

    for (const step of protenixModel.steps) {
      if (step.id !== 'overview') {
        expect(step.focusBlockIds.length).toBeGreaterThan(0)
      }
      for (const id of step.focusBlockIds) {
        expect(blockIds.has(id)).toBe(true)
      }
      for (const eid of step.highlightEdgeIds) {
        expect(edgeIds.has(eid)).toBe(true)
      }
    }
  })

  it('has valid from/to block references on every edge', () => {
    const blockIds = new Set(protenixModel.blocks.map(b => b.id))

    for (const edge of protenixModel.edges) {
      expect(blockIds.has(edge.from)).toBe(true)
      expect(blockIds.has(edge.to)).toBe(true)
    }
  })

  it('encodes faithful Protenix-v1 dimensions, block counts, and GitHub codeRefs', () => {
    const byId = new Map(protenixModel.blocks.map(b => [b.id, b]))

    expect(byId.get('s-input')?.params?.c_s_inputs).toBe(449)
    expect(byId.get('s-init')?.params?.c_s).toBe(384)
    expect(byId.get('z-init')?.params?.c_z).toBe(128)
    expect(byId.get('trunk-recycle-gate')?.params?.N_cycle_infer).toBe(10)
    expect(byId.get('template-embedder')?.stackCount).toBe(2)
    expect(byId.get('template-embedder')?.params?.c).toBe(64)
    expect(byId.get('msa-embedder')?.params?.c_m).toBe(64)
    expect(byId.get('msa-stack')?.stackCount).toBe(4)
    expect(byId.get('pairformer-pair')?.stackCount).toBe(48)
    expect(byId.get('pairformer-single')?.stackCount).toBe(48)
    expect(byId.get('diffusion-conditioning')?.params?.c_fourier).toBe(256)
    expect(byId.get('diffusion-transformer')?.stackCount).toBe(24)
    expect(byId.get('diffusion-transformer')?.params?.c_token).toBe(768)
    expect(byId.get('denoised-coords')?.params?.N_step).toBe(200)
    expect(byId.get('aux-pairformer')?.stackCount).toBe(4)
    expect(byId.get('constraint-embedder')?.params?.c_constraint_z).toBe(128)
    expect(byId.get('shared-var-cache')?.params?.reused_steps).toBe(200)
    expect(byId.get('tfg-guidance')?.params?.potentials).toBe(8)
    expect(byId.get('distogram-head')?.params?.no_bins).toBe(64)

    for (const block of protenixModel.blocks) {
      expect(block.codeRef?.url).toContain('https://github.com/bytedance/Protenix/blob/main/')
      expect(block.detailedSpec?.subStages.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('computes a valid non-overlapping stage layout with all 23 blocks placed', () => {
    expect(protenixModel.blocks).toHaveLength(23)
    const layout = computeStageLayout({ model: protenixModel })
    expect(layout.plates.length).toBe(protenixModel.stages?.length)
    for (const block of protenixModel.blocks) {
      expect(layout.blockPositions.has(block.id)).toBe(true)
    }
    for (let i = 0; i < protenixModel.blocks.length; i++) {
      for (let j = i + 1; j < protenixModel.blocks.length; j++) {
        const a = protenixModel.blocks[i]!
        const b = protenixModel.blocks[j]!
        const pa = layout.blockPositions.get(a.id)!
        const pb = layout.blockPositions.get(b.id)!
        const overlapX = Math.abs(pa[0] - pb[0]) < (a.size[0] + b.size[0]) / 2
        const overlapY = Math.abs(pa[1] - pb[1]) < (a.size[1] + b.size[1]) / 2
        const overlapZ = Math.abs(pa[2] - pb[2]) < (a.size[2] + b.size[2]) / 2
        expect(overlapX && overlapY && overlapZ).toBe(false)
      }
    }
  })

  it('switches cleanly in useVisualizerStore between openfold3 and protenix', () => {
    setActivePinia(createPinia())
    const store = useVisualizerStore()

    expect(store.activeModelId).toBe('openfold3')
    store.setModel('protenix')
    expect(store.activeModelId).toBe('protenix')
    expect(store.activeModel.id).toBe('protenix')
    expect(store.activeStep?.id).toBe('overview')
    expect(store.totalSteps).toBe(10)
    expect(store.recycleCycle).toBe(4)

    store.setModel('openfold3')
    expect(store.activeModelId).toBe('openfold3')
  })
})
