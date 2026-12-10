import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

describe('compare model selection (Ctrl+Click & Shift+Click)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('Ctrl+Click on a second model enters compare mode with only those 2 models', () => {
    const store = useVisualizerStore()
    store.setModel('openfold3')

    store.toggleCompareModel('boltz2')

    expect(store.viewMode).toBe('compare')
    expect(store.compareModels.map(m => m.id)).toEqual(['openfold3', 'boltz2'])
  })

  it('Ctrl+Click in compare mode adds/removes models while enforcing at least 2 models', () => {
    const store = useVisualizerStore()
    store.setModel('openfold3')
    store.toggleCompareModel('boltz2')
    store.toggleCompareModel('openfold2')

    expect(store.compareModels.map(m => m.id)).toEqual(['openfold3', 'openfold2', 'boltz2'])

    // Removing one when 3 are selected works
    store.toggleCompareModel('openfold2')
    expect(store.compareModels.map(m => m.id)).toEqual(['openfold3', 'boltz2'])

    // Removing when only 2 are selected is a no-op
    store.toggleCompareModel('boltz2')
    expect(store.compareModels.map(m => m.id)).toEqual(['openfold3', 'boltz2'])
  })

  it('Shift+Click selects a contiguous range of 2+ models for compare mode', () => {
    const store = useVisualizerStore()
    store.setModel('openfold3')

    store.selectCompareRange('protenix')

    expect(store.viewMode).toBe('compare')
    expect(store.compareModels.map(m => m.id)).toEqual(['openfold3', 'openfold2', 'protenix'])
  })

  it('setCompareModels preserves explicit hash order and falls back to all when < 2 valid', () => {
    const store = useVisualizerStore()
    store.setCompareModels(['boltz2', 'openfold2'])

    expect(store.viewMode).toBe('compare')
    expect(store.compareModels.map(m => m.id)).toEqual(['boltz2', 'openfold2'])

    store.setCompareModels(['only-one'])
    expect(store.compareModels.length).toBeGreaterThanOrEqual(2)
  })
})
