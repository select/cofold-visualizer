<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CodeRef } from '~/types/architecture'

const props = defineProps<{
  codeRef: CodeRef
}>()

interface CodeLine {
  num: number
  text: string
  active: boolean
}

const ROW_HEIGHT = 2
const ROW_GAP = 1
const ROW_PITCH = ROW_HEIGHT + ROW_GAP

const codeScrollRef = ref<HTMLElement | null>(null)
const codeContentRef = ref<HTMLElement | null>(null)
const minimapRef = ref<HTMLElement | null>(null)
const minimapContentRef = ref<HTMLElement | null>(null)
const isExpanded = ref(false)
const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null
let resizeObserver: ResizeObserver | null = null
let isDraggingMinimap = false

const scrollTopPx = ref(0)
const scrollHeightPx = ref(0)
const clientHeightPx = ref(0)
const minimapViewportHeight = ref(0)

const codeLines = computed<CodeLine[]>(() => {
  const before = props.codeRef.contextBefore ?? []
  const snippet = props.codeRef.snippet ?? []
  const after = props.codeRef.contextAfter ?? []
  const start = props.codeRef.startLine ?? 1
  const firstNum = Math.max(1, start - before.length)

  const lines: CodeLine[] = []
  let idx = 0
  for (const text of before) {
    lines.push({ num: firstNum + idx++, text, active: false })
  }
  for (const text of snippet) {
    lines.push({ num: firstNum + idx++, text, active: true })
  }
  for (const text of after) {
    lines.push({ num: firstNum + idx++, text, active: false })
  }
  return lines
})

const firstActiveNum = computed<number | null>(() => {
  const found = codeLines.value.find(l => l.active)
  return found ? found.num : null
})

const fileName = computed(() => {
  const parts = props.codeRef.file.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? props.codeRef.file
})

const lineRangeLabel = computed(() => {
  const start = props.codeRef.startLine ?? 1
  const count = props.codeRef.snippet?.length ?? 0
  if (count <= 1) return `L${start}`
  return `L${start}–L${start + count - 1}`
})

const githubUrl = computed(() => {
  const url = props.codeRef.url
  if (!url) return ''
  if (url.includes('#L')) return url
  return props.codeRef.startLine ? `${url}#L${props.codeRef.startLine}` : url
})

function syncScrollMetrics() {
  const el = codeScrollRef.value
  if (el && el.scrollHeight > 0) {
    scrollTopPx.value = el.scrollTop
    scrollHeightPx.value = el.scrollHeight
    clientHeightPx.value = el.clientHeight
  } else {
    scrollTopPx.value = 0
    scrollHeightPx.value = 0
    clientHeightPx.value = 0
  }

  const minimap = minimapRef.value
  minimapViewportHeight.value = minimap ? minimap.clientHeight : 0
}

async function copyActiveSnippet() {
  const snippetText = (props.codeRef.snippet ?? []).join('\n')
  if (!snippetText) return
  try {
    await navigator.clipboard.writeText(snippetText)
    copied.value = true
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    // Clipboard API unavailable
  }
}

function scrollToActiveLine() {
  const scroller = codeScrollRef.value
  if (!scroller) return
  const firstActive = scroller.querySelector<HTMLElement>('[data-active-line="true"]')
  if (firstActive) {
    const scrollerRect = scroller.getBoundingClientRect()
    const activeRect = firstActive.getBoundingClientRect()
    const relativeTop =
      activeRect.height > 0
        ? activeRect.top - scrollerRect.top + scroller.scrollTop
        : firstActive.offsetTop
    const targetTop = Math.max(0, relativeTop - 36)
    scroller.scrollTop = targetTop
  } else {
    scroller.scrollTop = 0
  }
  syncScrollMetrics()
}

onMounted(async () => {
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      syncScrollMetrics()
    })
    if (codeScrollRef.value) resizeObserver.observe(codeScrollRef.value)
    if (codeContentRef.value) resizeObserver.observe(codeContentRef.value)
    if (minimapRef.value) resizeObserver.observe(minimapRef.value)
  }
  await nextTick()
  scrollToActiveLine()
})

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
})

watch(
  () => [props.codeRef.file, props.codeRef.startLine, props.codeRef.snippet?.length],
  async () => {
    await nextTick()
    scrollToActiveLine()
  },
  { immediate: true, flush: 'post' }
)

watch(isExpanded, async () => {
  await nextTick()
  syncScrollMetrics()
})

interface MinimapSeg {
  w: number
  cls: string
}

interface MinimapRow {
  indent: number
  segs: MinimapSeg[]
  active: boolean
}

function tokenSegClass(cls: string): string {
  if (cls.includes('purple')) return 'bg-purple-500/80 dark:bg-purple-400/85'
  if (cls.includes('emerald')) return 'bg-emerald-500/80 dark:bg-emerald-400/85'
  if (cls.includes('amber-600') || cls.includes('amber-300')) {
    return 'bg-amber-500/80 dark:bg-amber-300/85'
  }
  if (cls.includes('amber')) return 'bg-amber-600/75 dark:bg-amber-200/80'
  if (cls.includes('rose')) return 'bg-rose-500/80 dark:bg-rose-400/85'
  if (cls.includes('sky')) return 'bg-sky-500/80 dark:bg-sky-400/85'
  if (cls.includes('italic')) return 'bg-n-faint/55'
  return 'bg-n-muted/65'
}

function lineToMinimapRow(text: string, active: boolean): MinimapRow {
  const leading = Math.max(0, text.search(/\S|$/))
  const trimmed = text.trim()
  if (!trimmed) return { indent: 0, segs: [], active }

  const segs: MinimapSeg[] = []
  for (const tok of tokenizePython(trimmed)) {
    if (/^\s+$/.test(tok.text)) continue
    const w = Math.min(24, Math.max(1.5, tok.text.length * 1.15))
    segs.push({ w, cls: tokenSegClass(tok.cls) })
    if (segs.length >= 6) break
  }
  return {
    indent: Math.min(34, leading * 2.1),
    segs,
    active,
  }
}

const minimapRows = computed<MinimapRow[]>(() =>
  codeLines.value.map(line => lineToMinimapRow(line.text, line.active))
)

const minimapContentHeight = computed(() => codeLines.value.length * ROW_PITCH)

const activeRange = computed(() => {
  const beforeLen = props.codeRef.contextBefore?.length ?? 0
  const snippetLen = props.codeRef.snippet?.length ?? 0
  if (minimapRows.value.length === 0 || snippetLen === 0) {
    return { topPx: 0, heightPx: 0 }
  }
  return {
    topPx: beforeLen * ROW_PITCH,
    heightPx: Math.max(ROW_PITCH, snippetLen * ROW_PITCH),
  }
})

const viewportRange = computed(() => {
  const contentHeight = minimapContentHeight.value
  const scrollHeight = scrollHeightPx.value
  if (contentHeight <= 0) {
    return { topPx: 0, heightPx: 0 }
  }
  if (scrollHeight <= 0) {
    return { topPx: 0, heightPx: contentHeight }
  }
  const rawTop = (scrollTopPx.value / scrollHeight) * contentHeight
  const topPx = Math.min(contentHeight, Math.max(0, rawTop))
  const rawHeight = (clientHeightPx.value / scrollHeight) * contentHeight
  const heightPx = Math.min(contentHeight - topPx, Math.max(ROW_PITCH * 2, rawHeight))
  return { topPx, heightPx }
})

const minimapTranslateY = computed(() => {
  const contentHeight = minimapContentHeight.value
  const viewportHeight = minimapViewportHeight.value
  if (viewportHeight <= 0 || contentHeight <= viewportHeight) {
    return 0
  }
  const maxScroll = Math.max(1, scrollHeightPx.value - clientHeightPx.value)
  const scrollFrac = Math.min(1, Math.max(0, scrollTopPx.value / maxScroll))
  return -(scrollFrac * (contentHeight - viewportHeight))
})

function scrubMinimapToClientY(clientY: number) {
  const contentEl = minimapContentRef.value
  const scroller = codeScrollRef.value
  const contentHeight = minimapContentHeight.value
  if (!contentEl || !scroller || contentHeight <= 0) return
  const rect = contentEl.getBoundingClientRect()
  const y = clientY - rect.top
  const frac = Math.min(1, Math.max(0, y / contentHeight))
  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  const targetTop = Math.max(
    0,
    Math.min(maxScroll, frac * scroller.scrollHeight - scroller.clientHeight / 2)
  )
  scroller.scrollTo?.({ top: targetTop })
  syncScrollMetrics()
}

function onMinimapPointerDown(e: PointerEvent) {
  isDraggingMinimap = true
  ;(e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId)
  scrubMinimapToClientY(e.clientY)
}

function onMinimapPointerMove(e: PointerEvent) {
  if (!isDraggingMinimap) return
  scrubMinimapToClientY(e.clientY)
}

function onMinimapPointerUp(e: PointerEvent) {
  if (!isDraggingMinimap) return
  isDraggingMinimap = false
  ;(e.currentTarget as HTMLElement | null)?.releasePointerCapture?.(e.pointerId)
}

interface TreeNode {
  name: string
  depth: number
  kind: 'dir' | 'file'
  fullPath?: string
  open?: boolean
}

const FILE_TREE: TreeNode[] = [
  { name: 'openfold3', depth: 0, kind: 'dir', open: true },
  { name: 'configs', depth: 1, kind: 'dir', open: false },
  { name: 'datasets', depth: 1, kind: 'dir', open: false },
  { name: 'projects', depth: 1, kind: 'dir', open: true },
  { name: 'of3_all_atom', depth: 2, kind: 'dir', open: true },
  {
    name: 'model.py',
    depth: 3,
    kind: 'file',
    fullPath: 'openfold3/projects/of3_all_atom/model.py',
  },
  {
    name: 'model_config.py',
    depth: 3,
    kind: 'file',
    fullPath: 'openfold3/projects/of3_all_atom/config/model_config.py',
  },
  { name: 'core', depth: 1, kind: 'dir', open: true },
  { name: 'metrics', depth: 2, kind: 'dir', open: true },
  {
    name: 'confidence.py',
    depth: 3,
    kind: 'file',
    fullPath: 'openfold3/core/metrics/confidence.py',
  },
  { name: 'model', depth: 2, kind: 'dir', open: true },
  { name: 'feature_embedders', depth: 3, kind: 'dir', open: true },
  {
    name: 'input_embedders.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/feature_embedders/input_embedders.py',
  },
  { name: 'heads', depth: 3, kind: 'dir', open: true },
  {
    name: 'head_modules.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/heads/head_modules.py',
  },
  {
    name: 'prediction_heads.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/heads/prediction_heads.py',
  },
  { name: 'latent', depth: 3, kind: 'dir', open: true },
  {
    name: 'base_blocks.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/latent/base_blocks.py',
  },
  {
    name: 'msa_module.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/latent/msa_module.py',
  },
  {
    name: 'pairformer.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/latent/pairformer.py',
  },
  {
    name: 'template_module.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/latent/template_module.py',
  },
  { name: 'layers', depth: 3, kind: 'dir', open: true },
  {
    name: 'attention_pair_bias.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/attention_pair_bias.py',
  },
  {
    name: 'diffusion_conditioning.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/diffusion_conditioning.py',
  },
  {
    name: 'diffusion_transformer.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/diffusion_transformer.py',
  },
  {
    name: 'msa.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/msa.py',
  },
  {
    name: 'outer_product_mean.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/outer_product_mean.py',
  },
  {
    name: 'sequence_local_atom_attention.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/sequence_local_atom_attention.py',
  },
  {
    name: 'transition.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/transition.py',
  },
  {
    name: 'triangular_attention.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/triangular_attention.py',
  },
  {
    name: 'triangular_multiplicative_update.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/layers/triangular_multiplicative_update.py',
  },
  { name: 'primitives', depth: 3, kind: 'dir', open: true },
  {
    name: 'activations.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/primitives/activations.py',
  },
  {
    name: 'attention.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/primitives/attention.py',
  },
  {
    name: 'linear.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/primitives/linear.py',
  },
  {
    name: 'normalization.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/primitives/normalization.py',
  },
  { name: 'structure', depth: 3, kind: 'dir', open: true },
  {
    name: 'augmentation.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/structure/augmentation.py',
  },
  {
    name: 'diffusion_module.py',
    depth: 4,
    kind: 'file',
    fullPath: 'openfold3/core/model/structure/diffusion_module.py',
  },
  { name: 'utils', depth: 2, kind: 'dir', open: true },
  {
    name: 'relpos.py',
    depth: 3,
    kind: 'file',
    fullPath: 'openfold3/core/utils/relpos.py',
  },
  { name: 'tests', depth: 1, kind: 'dir', open: false },
  { name: 'pyproject.toml', depth: 1, kind: 'file' },
  { name: 'README.md', depth: 1, kind: 'file' },
]

function isActiveFile(node: TreeNode): boolean {
  return node.kind === 'file' && node.fullPath === props.codeRef.file
}

const TREE_ROW_HEIGHT = 16
const treeTranslateY = computed(() => {
  const activeIdx = FILE_TREE.findIndex(n => isActiveFile(n))
  if (activeIdx < 0) return 0
  const halfHeight = isExpanded.value ? 240 : 140
  return Math.round(halfHeight - activeIdx * TREE_ROW_HEIGHT - TREE_ROW_HEIGHT / 2)
})

interface Token {
  text: string
  cls: string
}

const PY_KEYWORDS = new Set([
  'class',
  'def',
  'return',
  'for',
  'in',
  'if',
  'else',
  'elif',
  'range',
  'with',
  'as',
  'None',
  'True',
  'False',
  'self',
  'super',
  'import',
  'from',
  'not',
  'and',
  'or',
  'is',
  'lambda',
  'yield',
  'while',
  'break',
  'continue',
  'assert',
  'del',
  'pass',
  'raise',
  'try',
  'except',
  'finally',
])

function tokenizePython(line: string): Token[] {
  const tokens: Token[] = []
  const commentIdx = line.indexOf('#')
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : ''

  const regex =
    /('[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|[^\sA-Za-z0-9_'"]+|\s+)/g
  let m: RegExpExecArray | null
  while ((m = regex.exec(codePart)) !== null) {
    const t = m[0]
    if (/^\s+$/.test(t)) {
      tokens.push({ text: t, cls: '' })
    } else if (t.startsWith("'") || t.startsWith('"')) {
      tokens.push({ text: t, cls: 'text-emerald-600 dark:text-emerald-400' })
    } else if (/^\d/.test(t)) {
      tokens.push({ text: t, cls: 'text-amber-600 dark:text-amber-300' })
    } else if (t === 'self') {
      tokens.push({ text: t, cls: 'text-rose-600 dark:text-rose-400' })
    } else if (PY_KEYWORDS.has(t)) {
      tokens.push({ text: t, cls: 'text-purple-600 dark:text-purple-400 font-medium' })
    } else if (/^[A-Z]/.test(t)) {
      tokens.push({ text: t, cls: 'text-amber-700 dark:text-amber-200' })
    } else if (codePart.slice(m.index + t.length).startsWith('(')) {
      tokens.push({ text: t, cls: 'text-sky-600 dark:text-sky-400' })
    } else {
      tokens.push({ text: t, cls: 'text-n-text' })
    }
  }

  if (commentPart) {
    tokens.push({ text: commentPart, cls: 'text-n-faint italic' })
  }
  return tokens
}
</script>

<template>
  <div
    v-if="codeLines.length"
    class="mt-3 flex flex-col overflow-hidden rounded-md border border-n-border bg-[var(--n-callout-neutral)]"
  >
    <!-- Compact Top Toolbar -->
    <div
      class="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-n-border bg-n-sidebar/60 px-2.5 text-[11px]"
    >
      <div class="flex min-w-0 items-center gap-1.5">
        <span class="i-lucide-file-code-2 h-3.5 w-3.5 shrink-0 text-n-muted"></span>
        <span class="n-mono truncate font-medium text-n-text" :title="codeRef.file">{{
          fileName
        }}</span>
        <span
          v-if="codeRef.symbol"
          class="n-mono hidden max-w-[200px] truncate rounded bg-n-hover px-1.5 py-0.5 text-[10px] text-n-muted sm:inline-block"
          :title="codeRef.symbol"
        >
          {{ codeRef.symbol }}
        </span>
        <span
          class="n-mono shrink-0 rounded border border-n-border bg-n-bg/70 px-1.5 py-0.5 text-[10px] tabular-nums text-n-muted"
        >
          {{ lineRangeLabel }}
        </span>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <button
          type="button"
          class="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-n-muted transition-colors hover:bg-n-hover hover:text-n-text"
          :title="copied ? 'Copied!' : 'Copy active snippet'"
          @click="copyActiveSnippet"
        >
          <span
            class="h-3.5 w-3.5"
            :class="copied ? 'i-lucide-check text-emerald-500' : 'i-lucide-copy'"
          ></span>
          <span class="hidden sm:inline">{{ copied ? 'Copied' : 'Copy' }}</span>
        </button>

        <button
          type="button"
          class="inline-flex h-6 w-6 items-center justify-center rounded text-n-muted transition-colors hover:bg-n-hover hover:text-n-text"
          :title="isExpanded ? 'Collapse code height' : 'Expand code height'"
          :aria-label="isExpanded ? 'Collapse code height' : 'Expand code height'"
          @click="isExpanded = !isExpanded"
        >
          <span
            class="h-3.5 w-3.5"
            :class="isExpanded ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'"
          ></span>
        </button>

        <a
          v-if="githubUrl"
          :href="githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-n-muted transition-colors hover:bg-n-hover hover:text-n-text"
          title="Open in GitHub"
        >
          <span class="i-mdi-github h-3.5 w-3.5"></span>
          <span class="i-lucide-arrow-up-right h-3 w-3"></span>
        </a>
      </div>
    </div>

    <!-- 3-Column Body -->
    <div
      class="flex overflow-hidden transition-[height] duration-200 ease-out"
      :class="isExpanded ? 'h-[480px]' : 'h-[280px]'"
    >
      <!-- Code snippet -->
      <div
        ref="codeScrollRef"
        class="n-mono relative min-w-0 flex-1 overflow-auto py-2 text-[11px] leading-[1.45]"
        @scroll="syncScrollMetrics"
      >
        <div ref="codeContentRef" class="min-w-max">
          <div
            v-for="line in codeLines"
            :key="line.num"
            :data-active-line="line.active && line.num === firstActiveNum ? 'true' : undefined"
            class="flex min-w-max items-baseline pr-3 transition-opacity"
            :class="
              line.active
                ? 'border-l-2 border-l-[#337ea9] bg-[#337ea9]/[0.07] opacity-100 dark:border-l-[#5aa6d1] dark:bg-[#5aa6d1]/[0.09]'
                : 'border-l-2 border-l-transparent opacity-45'
            "
          >
            <span
              class="w-9 shrink-0 select-none pr-2 text-right text-[10px] tabular-nums text-n-faint"
              >{{ line.num }}</span
            >
            <span class="whitespace-pre">
              <template v-for="(tok, ti) in tokenizePython(line.text)" :key="ti">
                <span :class="tok.cls">{{ tok.text }}</span>
              </template>
            </span>
          </div>
        </div>
      </div>

      <!-- Zed-style scroll-synced minimap with click-and-drag scrubbing -->
      <div
        ref="minimapRef"
        data-minimap
        class="relative w-[50px] shrink-0 cursor-pointer select-none overflow-hidden border-l border-n-border bg-n-bg/50 px-1"
        title="Click or drag to jump"
        aria-hidden="true"
        @pointerdown="onMinimapPointerDown"
        @pointermove="onMinimapPointerMove"
        @pointerup="onMinimapPointerUp"
        @pointercancel="onMinimapPointerUp"
      >
        <div
          ref="minimapContentRef"
          data-minimap-content
          class="relative w-full"
          :style="{
            height: `${minimapContentHeight}px`,
            transform: `translateY(${minimapTranslateY}px)`,
          }"
        >
          <!-- Active snippet indicator stripe -->
          <div
            v-if="activeRange.heightPx > 0"
            data-minimap-active
            class="pointer-events-none absolute inset-x-0 bg-[#337ea9]/[0.08] dark:bg-[#5aa6d1]/[0.10]"
            :style="{
              top: `${activeRange.topPx}px`,
              height: `${activeRange.heightPx}px`,
            }"
          >
            <div class="absolute inset-y-0 left-0 w-[2px] bg-[#337ea9] dark:bg-[#5aa6d1]"></div>
          </div>

          <!-- Live scroll-synced viewport slider -->
          <div
            v-if="viewportRange.heightPx > 0"
            data-minimap-viewport
            class="pointer-events-none absolute inset-x-0 border-y border-n-text/20 bg-n-text/[0.08]"
            :style="{
              top: `${viewportRange.topPx}px`,
              height: `${viewportRange.heightPx}px`,
            }"
          >
            <div class="absolute inset-y-0 right-0 w-[2.5px] bg-n-muted/60"></div>
          </div>

          <!-- Dense multi-token code lines -->
          <div class="relative z-10 flex flex-col pr-[3px]" :style="{ gap: `${ROW_GAP}px` }">
            <div
              v-for="(row, ri) in minimapRows"
              :key="ri"
              data-minimap-row
              class="flex shrink-0 items-center gap-[1.5px]"
              :class="row.active ? 'opacity-95' : 'opacity-40'"
              :style="{ height: `${ROW_HEIGHT}px`, paddingLeft: `${row.indent}%` }"
            >
              <span
                v-for="(seg, si) in row.segs"
                :key="si"
                class="h-full shrink-0 rounded-[0.5px]"
                :class="seg.cls"
                :style="{ width: `${seg.w}px` }"
              ></span>
            </div>
          </div>
        </div>
      </div>

      <!-- Mini file tree (same height as snippet & minimap, active file centered) -->
      <div
        class="relative hidden w-[148px] shrink-0 select-none flex-col overflow-hidden border-l border-n-border bg-n-sidebar/60 sm:flex"
        aria-label="Repository file tree"
      >
        <div
          class="transition-transform duration-200 ease-out"
          :style="{ transform: `translateY(${treeTranslateY}px)` }"
        >
          <div
            v-for="(node, ni) in FILE_TREE"
            :key="ni"
            class="flex h-[16px] items-center gap-1 pr-2 text-[10px] leading-none"
            :class="
              isActiveFile(node)
                ? 'bg-n-hover font-medium text-n-text opacity-100'
                : 'text-n-muted opacity-40'
            "
            :style="{ paddingLeft: `${6 + node.depth * 8}px` }"
          >
            <span
              v-if="node.kind === 'dir'"
              class="h-2.5 w-2.5 shrink-0 text-n-muted"
              :class="node.open ? 'i-lucide-folder-open' : 'i-lucide-folder'"
            ></span>
            <span
              v-else
              class="h-2.5 w-2.5 shrink-0 rounded-[2px] text-center text-[8px] font-bold leading-[10px]"
              :class="
                isActiveFile(node)
                  ? 'bg-[#337ea9]/20 text-[#337ea9] dark:bg-[#5aa6d1]/20 dark:text-[#5aa6d1]'
                  : 'text-n-faint'
              "
              >{{ node.name.endsWith('.py') ? 'py' : '·' }}</span
            >
            <span class="truncate">{{ node.name }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
