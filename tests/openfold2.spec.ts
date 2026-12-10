import { describe, expect, it } from 'vitest'
import { openfold2Model } from '~/models/openfold2'
import { computeStageLayout } from '~/engine/stageLayout'
import { getDetailPlugin } from '~/engine/details'

describe('openfold2Model spec & 3D layout integrity', () => {
  it('exposes complete OpenFold (AlphaFold2) model metadata as available', () => {
    expect(openfold2Model.id).toBe('openfold2')
    expect(openfold2Model.status).toBe('available')
    expect(openfold2Model.repoUrl).toBe('https://github.com/aqlaboratory/openfold')
    expect(openfold2Model.recycleConfig?.gateBlockId).toBe('recycling-embedder')
    expect(openfold2Model.recycleConfig?.cycleCount).toBe(4)
  })

  it('defines sequential walkthrough steps with valid block & edge references', () => {
    const blockIds = new Set(openfold2Model.blocks.map(b => b.id))
    const edgeIds = new Set(openfold2Model.edges.map(e => e.id))

    expect(openfold2Model.steps.length).toBe(8)
    openfold2Model.steps.forEach((step, idx) => {
      expect(step.index).toBe(idx)
      for (const bid of step.focusBlockIds) {
        expect(blockIds.has(bid), `Step ${step.id} unknown block ${bid}`).toBe(true)
      }
      for (const eid of step.highlightEdgeIds) {
        expect(edgeIds.has(eid), `Step ${step.id} unknown edge ${eid}`).toBe(true)
      }
    })
  })

  it('uses real aqlaboratory/openfold codeRef URLs and non-empty snippets', () => {
    const refs = [
      ...openfold2Model.blocks.map(b => b.codeRef).filter(Boolean),
      ...openfold2Model.steps.map(s => s.codeRef).filter(Boolean),
    ]
    expect(refs.length).toBeGreaterThanOrEqual(openfold2Model.blocks.length)
    for (const ref of refs) {
      expect(ref!.url).toMatch(/^https:\/\/github\.com\/aqlaboratory\/openfold\/blob\/main\//)
      expect(ref!.file.length).toBeGreaterThan(0)
      expect(ref!.snippet?.length ?? 0).toBeGreaterThan(0)
    }
  })

  it('captures OpenFold2 modules, valid edges, and registered IPA detail plugin', () => {
    const blockIds = new Set(openfold2Model.blocks.map(b => b.id))
    const edgeIds = new Set(openfold2Model.edges.map(e => e.id))

    const expectedBlocks = [
      'input-features',
      'input-embedder-msa',
      'input-embedder-pair',
      'recycling-embedder',
      'template-angle-embedder',
      'template-pair-embedder',
      'extra-msa-stack',
      'evoformer-msa',
      'evoformer-pair',
      'single-projection',
      'structure-module-ipa',
      'atom37-coords',
      'auxiliary-heads',
    ]
    for (const id of expectedBlocks) {
      expect(blockIds.has(id), `Missing expected block ${id}`).toBe(true)
    }

    const ipaBlock = openfold2Model.blocks.find(b => b.id === 'structure-module-ipa')
    expect(ipaBlock?.detailedSpec?.kind).toBe('ipa-structure')
    expect(getDetailPlugin('ipa-structure')).toBeDefined()

    for (const edge of openfold2Model.edges) {
      expect(blockIds.has(edge.from), `Edge ${edge.id} unknown from ${edge.from}`).toBe(true)
      expect(blockIds.has(edge.to), `Edge ${edge.id} unknown to ${edge.to}`).toBe(true)
      if (edge.mergeTargetEdgeId) {
        expect(
          edgeIds.has(edge.mergeTargetEdgeId),
          `Edge ${edge.id} unknown mergeTargetEdgeId ${edge.mergeTargetEdgeId}`
        ).toBe(true)
      }
    }
  })

  it('computes a valid non-overlapping 3D stage layout across all blocks', () => {
    const layout = computeStageLayout({ model: openfold2Model })
    expect(layout.plates.length).toBe(openfold2Model.stages?.length)

    const boxes = openfold2Model.blocks.map(block => {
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
