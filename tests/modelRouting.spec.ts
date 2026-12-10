import { describe, expect, it } from 'vitest'
import { MODELS, getModelBySlug, getModelSlug, toKebabSlug } from '~/models/registry'

describe('model kebab-case routing', () => {
  it('assigns unique lowercase kebab-case slugs to all models', () => {
    const slugs = MODELS.map(m => getModelSlug(m.id))
    expect(new Set(slugs).size).toBe(MODELS.length)
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    }
  })

  it('resolves canonical kebab-case slugs for all models', () => {
    expect(getModelBySlug('openfold-3')?.id).toBe('openfold3')
    expect(getModelBySlug('openfold-2')?.id).toBe('openfold2')
    expect(getModelBySlug('protenix')?.id).toBe('protenix')
    expect(getModelBySlug('boltz-2')?.id).toBe('boltz2')
    expect(getModelBySlug('esmfold')?.id).toBe('esmfold')
    expect(getModelBySlug('simplefold-2')?.id).toBe('simplefold2')
  })

  it('resolves friendly shorthand aliases (boltz, of2, of3, af2)', () => {
    expect(getModelBySlug('boltz')?.id).toBe('boltz2')
    expect(getModelBySlug('of2')?.id).toBe('openfold2')
    expect(getModelBySlug('af2')?.id).toBe('openfold2')
    expect(getModelBySlug('of3')?.id).toBe('openfold3')
    expect(getModelBySlug('BOLTZ-2')?.id).toBe('boltz2')
  })

  it('returns undefined for unknown slugs and converts camel/number ids to kebab-case', () => {
    expect(getModelBySlug('nonexistent-model')).toBeUndefined()
    expect(toKebabSlug('chai1')).toBe('chai-1')
    expect(toKebabSlug('openFold2')).toBe('open-fold-2')
  })
})
