import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import * as vueRuntime from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import type { CodeRef } from '~/types/architecture'

const require = createRequire(import.meta.url)

function loadCodeSnippetViewer() {
  const filePath = resolve(process.cwd(), 'app/components/notion/CodeSnippetViewer.vue')
  const source = readFileSync(filePath, 'utf-8')
  const { descriptor } = parse(source, { filename: filePath })
  const compiled = compileScript(descriptor, {
    id: 'code-snippet-viewer',
    inlineTemplate: true,
  })
  const transpiled = ts.transpileModule(compiled.content, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })

  const mod: { exports: { default?: vueRuntime.Component } } = { exports: {} }
  const customRequire = (id: string) => {
    if (id === 'vue') return vueRuntime
    return require(id)
  }
  const fn = new Function('exports', 'require', 'module', transpiled.outputText)
  fn(mod.exports, customRequire, mod)
  return mod.exports.default!
}

const CodeSnippetViewer = loadCodeSnippetViewer()

function makeCodeRef(beforeCount: number, snippetCount: number, afterCount: number): CodeRef {
  return {
    file: 'openfold3/core/model/layers/transition.py',
    url: 'https://github.com/aqlaboratory/openfold-3/blob/main/openfold3/core/model/layers/transition.py',
    symbol: 'Transition.forward',
    startLine: beforeCount + 1,
    contextBefore: Array.from({ length: beforeCount }, (_, i) => `before_${i} = ${i}`),
    snippet: Array.from({ length: snippetCount }, (_, i) => `    active_${i} = self.proj(x)`),
    contextAfter: Array.from({ length: afterCount }, (_, i) => `after_${i} = ${i}`),
  }
}

describe('CodeSnippetViewer minimap', () => {
  it('renders exactly codeLines.length rows with no synthetic padding rows', () => {
    // Small snippet (< 28 lines) previously triggered synthetic padding rows
    const codeRef = makeCodeRef(3, 5, 4)
    const totalLines = 3 + 5 + 4
    const wrapper = mount(CodeSnippetViewer, {
      props: { codeRef },
    })

    const rows = wrapper.findAll('[data-minimap-row]')
    expect(rows).toHaveLength(totalLines)

    const content = wrapper.get('[data-minimap-content]')
    expect(content.attributes('style')).toContain(`height: ${totalLines * 3}px`)
  })

  it('positions active highlight band at exact pixel coordinates (beforeLen * 3, snippetLen * 3)', () => {
    const beforeLen = 7
    const snippetLen = 11
    const afterLen = 17
    const codeRef = makeCodeRef(beforeLen, snippetLen, afterLen)
    const wrapper = mount(CodeSnippetViewer, {
      props: { codeRef },
    })

    const activeBand = wrapper.get('[data-minimap-active]')
    const style = activeBand.attributes('style') ?? ''
    expect(style).toContain(`top: ${beforeLen * 3}px`)
    expect(style).toContain(`height: ${snippetLen * 3}px`)
  })

  it('keeps viewport slider top and height within codeLines.length * 3 px across scroll states', async () => {
    const codeRef = makeCodeRef(10, 10, 15)
    const totalLines = 35
    const maxHeight = totalLines * 3

    const wrapper = mount(CodeSnippetViewer, {
      props: { codeRef },
    })
    await vueRuntime.nextTick()
    await vueRuntime.nextTick()

    // Initial state (happy-dom has 0 scrollHeight)
    const initialSlider = wrapper.get('[data-minimap-viewport]')
    const initialStyle = (initialSlider.element as HTMLElement).style
    const initialTop = parseFloat(initialStyle.top)
    const initialHeight = parseFloat(initialStyle.height)
    expect(initialTop).toBeGreaterThanOrEqual(0)
    expect(initialHeight).toBeLessThanOrEqual(maxHeight)
    expect(initialTop + initialHeight).toBeLessThanOrEqual(maxHeight)

    // Simulated scrolled state with real layout metrics
    const scrollerEl = wrapper.find('.n-mono.flex-1').element as HTMLElement
    Object.defineProperty(scrollerEl, 'scrollHeight', { value: 700, configurable: true })
    Object.defineProperty(scrollerEl, 'clientHeight', { value: 280, configurable: true })
    Object.defineProperty(scrollerEl, 'scrollTop', {
      value: 420,
      configurable: true,
      writable: true,
    })

    await wrapper.find('.n-mono.flex-1').trigger('scroll')

    const scrolledSlider = wrapper.get('[data-minimap-viewport]')
    const scrolledStyle = (scrolledSlider.element as HTMLElement).style
    const topPx = parseFloat(scrolledStyle.top)
    const heightPx = parseFloat(scrolledStyle.height)

    // 420 / 700 * 105 = 63px, 280 / 700 * 105 = 42px
    expect(topPx).toBeCloseTo(63, 5)
    expect(heightPx).toBeCloseTo(42, 5)
    expect(topPx + heightPx).toBeLessThanOrEqual(maxHeight)
  })
})
