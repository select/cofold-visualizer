import { describe, expect, it, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { esmfoldModel } from '~/models/esmfold'
import { MODELS, getModelById } from '~/models/registry'
import { computeStageLayout } from '~/engine/stageLayout'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

describe('esmfoldModel spec & registry integration', () => {
  it('is registered in MODELS as an available model', () => {
    const found = getModelById('esmfold')
    expect(found).toBeDefined()
    expect(found?.status).toBe('available')
    expect(MODELS.some(m => m.id === 'esmfold')).toBe(true)
  })

  it('defines sequential walkthrough steps with valid block & edge references', () => {
    const blockIds = new Set(esmfoldModel.blocks.map(b => b.id))
    const edgeIds = new Set(esmfoldModel.edges.map(e => e.id))

    expect(esmfoldModel.steps.length).toBe(7)
    esmfoldModel.steps.forEach((step, idx) => {
      expect(step.index).toBe(idx)
      for (const bid of step.focusBlockIds) {
        expect(blockIds.has(bid), `Step ${step.id} unknown block ${bid}`).toBe(true)
      }
      for (const eid of step.highlightEdgeIds) {
        expect(edgeIds.has(eid), `Step ${step.id} unknown edge ${eid}`).toBe(true)
      }
    })
  })

  it('uses real Biohub/esm-archive codeRef URLs and non-empty snippets', () => {
    const refs = [
      ...esmfoldModel.blocks.map(b => b.codeRef).filter(Boolean),
      ...esmfoldModel.steps.map(s => s.codeRef).filter(Boolean),
    ]
    expect(refs.length).toBeGreaterThanOrEqual(esmfoldModel.blocks.length)
    for (const ref of refs) {
      expect(ref!.url).toMatch(/^https:\/\/github\.com\/Biohub\/esm-archive\/blob\/main\//)
      expect(ref!.file.length).toBeGreaterThan(0)
      expect(ref!.snippet?.length ?? 0).toBeGreaterThan(0)
    }
  })

  it('captures ESMFold single-sequence, ESM-2, Folding Trunk, and IPA architecture', () => {
    const aaBlock = esmfoldModel.blocks.find(b => b.id === 'aa-tokens')
    expect(aaBlock?.externalInputs?.inputSourceIds).toEqual(['protein-sequence'])
    expect(esmfoldModel.recycleConfig?.defaultCycle).toBe(4)

    const blockIds = new Set(esmfoldModel.blocks.map(b => b.id))
    expect(blockIds.has('esm2-encoder')).toBe(true)
    expect(blockIds.has('esm-s-combine')).toBe(true)
    expect(blockIds.has('trunk-seq')).toBe(true)
    expect(blockIds.has('trunk-pair')).toBe(true)
    expect(blockIds.has('ipa-layers')).toBe(true)
    expect(blockIds.has('atom37-coords')).toBe(true)
    expect(blockIds.has('plddt-head')).toBe(true)
    expect(blockIds.has('ptm-pae-head')).toBe(true)
    expect(blockIds.has('distogram-head')).toBe(true)

    for (const edge of esmfoldModel.edges) {
      expect(blockIds.has(edge.from), `Edge ${edge.id} unknown from ${edge.from}`).toBe(true)
      expect(blockIds.has(edge.to), `Edge ${edge.id} unknown to ${edge.to}`).toBe(true)
    }
  })

  it('computes a valid non-overlapping 3D stage layout across all blocks', () => {
    const layout = computeStageLayout({ model: esmfoldModel })
    expect(layout.plates.length).toBe(esmfoldModel.stages?.length)

    const boxes = esmfoldModel.blocks.map(block => {
      const pos = layout.blockPositions.get(block.id)!
      expect(pos).toBeDefined()
      const [sx, sy, sz] = block.size
      return {
        id: block.id,
        minX: pos[0] - sx / 2,
        maxX: pos[0] + sx / 2,
        minY: pos[1] - sy / 2,
        maxY: pos[1] + sy / 2,
        minZ: pos[2] - sz / 2,
        maxZ: pos[2] + sz / 2,
      }
    })

    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!
        const b = boxes[j]!
        const overlapX = a.minX < b.maxX - 0.05 && a.maxX > b.minX + 0.05
        const overlapY = a.minY < b.maxY - 0.05 && a.maxY > b.minY + 0.05
        const overlapZ = a.minZ < b.maxZ - 0.05 && a.maxZ > b.minZ + 0.05
        expect(
          overlapX && overlapY && overlapZ,
          `Blocks ${a.id} and ${b.id} overlap in 3D layout`
        ).toBe(false)
      }
    }
  })
})

describe('useVisualizerStore switching to ESMFold', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('switches activeModel to esmfold and syncs recycleCycle to 4', () => {
    const store = useVisualizerStore()
    store.setModel('esmfold')
    expect(store.activeModelId).toBe('esmfold')
    expect(store.activeModel.name).toBe('ESMFold')
    expect(store.recycleCycle).toBe(4)
    expect(store.activeStepIndex).toBe(0)
  })
})
