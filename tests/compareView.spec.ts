import { describe, expect, it, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { MODELS } from '~/models/registry'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

describe('Compare All Models store state & reordering', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('initializes compareModels with all available models in registry order', () => {
    const store = useVisualizerStore()
    const availableIds = MODELS.filter(m => m.status === 'available').map(m => m.id)
    expect(store.compareModels.map(m => m.id)).toEqual(availableIds)
    expect(store.compareModels.length).toBeGreaterThanOrEqual(5)
  })

  it('moves models up and down to place similar models next to each other', () => {
    const store = useVisualizerStore()
    const initial = store.compareModels.map(m => m.id)

    store.moveCompareModel(initial[2]!, 'up')
    expect(store.compareModels.map(m => m.id)[1]).toBe(initial[2])
    expect(store.compareModels.map(m => m.id)[2]).toBe(initial[1])

    store.moveCompareModel(initial[2]!, 'down')
    expect(store.compareModels.map(m => m.id)).toEqual(initial)
  })

  it('ignores out-of-bounds up/down moves and resets cleanly', () => {
    const store = useVisualizerStore()
    const initial = store.compareModels.map(m => m.id)

    store.moveCompareModel(initial[0]!, 'up')
    expect(store.compareModels.map(m => m.id)).toEqual(initial)

    store.moveCompareModel(initial[initial.length - 1]!, 'down')
    expect(store.compareModels.map(m => m.id)).toEqual(initial)

    store.reorderCompareModels(initial.length - 1, 0)
    expect(store.compareModels.map(m => m.id)[0]).toBe(initial[initial.length - 1])

    store.resetCompareOrder()
    expect(store.compareModels.map(m => m.id)).toEqual(initial)
  })

  it('supports switching to compare viewMode', () => {
    const store = useVisualizerStore()
    store.setViewMode('compare')
    expect(store.viewMode).toBe('compare')
  })
})
