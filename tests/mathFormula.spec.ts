import { describe, expect, it } from 'vitest'
import { parseMathFormula, type MathToken } from '~/utils/mathFormula'

function flattenText(tokens: MathToken[]): string {
  return tokens
    .map(t => {
      if (t.type === 'sub') return `_${flattenText(t.children)}`
      if (t.type === 'sup') return `^${flattenText(t.children)}`
      return t.value
    })
    .join('')
}

describe('parseMathFormula', () => {
  it('parses subscripts and superscripts into sub/sup tokens', () => {
    const tokens = parseMathFormula('pLDDT_i = 100 ∑_{b=1}^{50} p_{i,b} v_b')
    const subs = tokens.filter(t => t.type === 'sub')
    const sups = tokens.filter(t => t.type === 'sup')

    expect(subs).toHaveLength(4)
    expect(sups).toHaveLength(1)
    expect(flattenText(subs[0]!.type === 'sub' ? subs[0]!.children : [])).toBe('i')
    expect(flattenText(subs[1]!.type === 'sub' ? subs[1]!.children : [])).toBe('b=1')
    expect(flattenText(sups[0]!.type === 'sup' ? sups[0]!.children : [])).toBe('50')
    expect(flattenText(subs[2]!.type === 'sub' ? subs[2]!.children : [])).toBe('i,b')
  })

  it('handles nested braces in superscripts', () => {
    const tokens = parseMathFormula('s ∈ ℝ^{N_res × 384}')
    const sup = tokens.find(t => t.type === 'sup')
    expect(sup).toBeDefined()
    if (sup && sup.type === 'sup') {
      const innerSub = sup.children.find(c => c.type === 'sub')
      expect(innerSub).toBeDefined()
    }
  })

  it('keeps known snake_case identifiers like stop_grad intact', () => {
    const tokens = parseMathFormula('prev = stop_grad(m)')
    expect(tokens.some(t => t.type === 'fn' && t.value === 'stop_grad')).toBe(true)
  })
})
