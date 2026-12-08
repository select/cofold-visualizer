import { describe, expect, it, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { simplefold2Model } from '~/models/simplefold2'
import { MODELS, getModelById } from '~/models/registry'
import { computeStageLayout } from '~/engine/stageLayout'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

describe('simplefold2Model spec & registry integration', () => {
  it('is registered in MODELS as an available model and chai1 is removed', () => {
    const found = getModelById('simplefold2')
    expect(found).toBeDefined()
    expect(found?.status).toBe('available')
    expect(MODELS.some(m => m.id === 'simplefold2')).toBe(true)
    expect(getModelById('chai1')).toBeUndefined()
  })

  it('defines sequential walkthrough steps with valid block & edge references', () => {
    const blockIds = new Set(simplefold2Model.blocks.map(b => b.id))
    const edgeIds = new Set(simplefold2Model.edges.map(e => e.id))

    expect(simplefold2Model.steps.length).toBe(5)
    simplefold2Model.steps.forEach((step, idx) => {
      expect(step.index).toBe(idx)
      for (const bid of step.focusBlockIds) {
        expect(blockIds.has(bid), `Step ${step.id} unknown block ${bid}`).toBe(true)
      }
      for (const eid of step.highlightEdgeIds) {
        expect(edgeIds.has(eid), `Step ${step.id} unknown edge ${eid}`).toBe(true)
      }
    })
  })

  it('uses real apple-aiml-research/ml-simplefold codeRef URLs and non-empty snippets', () => {
    const refs = [
      ...simplefold2Model.blocks.map(b => b.codeRef).filter(Boolean),
      ...simplefold2Model.steps.map(s => s.codeRef).filter(Boolean),
    ]
    expect(refs.length).toBeGreaterThanOrEqual(simplefold2Model.blocks.length)
    for (const ref of refs) {
      expect(ref!.url).toMatch(
        /^https:\/\/github\.com\/apple-aiml-research\/ml-simplefold\/blob\/main\//
      )
      expect(ref!.file.length).toBeGreaterThan(0)
      expect(ref!.snippet?.length ?? 0).toBeGreaterThan(0)
    }
  })

  it('captures SimpleFold2 pure-Transformer flow-matching architecture (no Pairformer)', () => {
    const blockIds = new Set(simplefold2Model.blocks.map(b => b.id))
    expect(blockIds.has('plm-e1-msa')).toBe(true)
    expect(blockIds.has('plm-esmc-6b')).toBe(true)
    expect(blockIds.has('encoding-trunk')).toBe(true)
    expect(blockIds.has('atom-encoder')).toBe(true)
    expect(blockIds.has('flow-trunk')).toBe(true)
    expect(blockIds.has('atom-decoder')).toBe(true)
    expect(blockIds.has('flow-sampler')).toBe(true)
    expect(blockIds.has('confidence-head')).toBe(true)

    for (const edge of simplefold2Model.edges) {
      expect(blockIds.has(edge.from), `Edge ${edge.id} unknown from ${edge.from}`).toBe(true)
      expect(blockIds.has(edge.to), `Edge ${edge.id} unknown to ${edge.to}`).toBe(true)
    }
  })

  it('computes a valid non-overlapping 3D stage layout across all blocks', () => {
    const layout = computeStageLayout({ model: simplefold2Model })
    expect(layout.plates.length).toBe(simplefold2Model.stages?.length)

    const boxes = simplefold2Model.blocks.map(block => {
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

describe('useVisualizerStore switching to SimpleFold2', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('switches activeModel to simplefold2', () => {
    const store = useVisualizerStore()
    store.setModel('simplefold2')
    expect(store.activeModelId).toBe('simplefold2')
    expect(store.activeModel.name).toBe('SimpleFold2')
    expect(store.activeStepIndex).toBe(0)
  })
})
