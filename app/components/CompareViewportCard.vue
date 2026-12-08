<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SceneEngine } from '~/engine/SceneEngine'
import { useVisualizerStore } from '~/stores/useVisualizerStore'
import type { FoldingModelSpec } from '~/types/architecture'

const props = defineProps<{
  model: FoldingModelSpec
  index: number
  highlighted?: boolean
  resetNonce?: number
}>()

const emit = defineEmits<{
  (e: 'hover', modelId: string | null): void
}>()

const store = useVisualizerStore()
const containerRef = ref<HTMLElement | null>(null)
const webglError = ref<string | null>(null)

let engine: SceneEngine | null = null
let resizeObserver: ResizeObserver | null = null

function fitModel(immediate = false) {
  if (!engine) return
  engine.setFocus([], [])
  engine.fitEntireScene(1.14, immediate)
}

function syncDetailLevel() {
  if (!engine) return
  if (store.detailLevel === 'detailed') {
    const expandable = props.model.blocks.filter(b => Boolean(b.detailedSpec)).map(b => b.id)
    engine.setExpandedBlocks(expandable)
  } else {
    engine.setExpandedBlocks([])
  }
}

onMounted(() => {
  const el = containerRef.value
  if (!el) return

  try {
    engine = new SceneEngine(el, {})
  } catch (err) {
    webglError.value =
      err instanceof Error ? err.message : 'WebGL2 is unavailable in this browser environment.'
    return
  }

  engine.setTheme(store.theme)
  engine.setModel(props.model)
  engine.setCifText(store.cifText)
  engine.setTemplateCifText(store.templateCifText)
  engine.setFlowPlaying(false)
  engine.setRecycleCycle(props.model.recycleConfig?.defaultCycle ?? 4)
  engine.setDocsOpen(false)
  syncDetailLevel()
  fitModel(true)

  resizeObserver = new ResizeObserver(() => {
    engine?.resize()
    fitModel(true)
  })
  resizeObserver.observe(el)
})

watch(
  () => store.theme,
  theme => {
    engine?.setTheme(theme)
  }
)

watch(
  () => store.detailLevel,
  () => {
    syncDetailLevel()
    fitModel(false)
  }
)

watch(
  () => store.cifText,
  text => {
    engine?.setCifText(text)
  }
)

watch(
  () => store.templateCifText,
  text => {
    engine?.setTemplateCifText(text)
  }
)

watch(
  () => props.resetNonce,
  () => {
    fitModel(false)
  }
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  engine?.dispose()
  engine = null
})
</script>

<template>
  <section
    class="relative min-h-0 w-full flex-1 border-b border-n-border/70 bg-n-canvas transition-[box-shadow] duration-150 last:border-b-0"
    :class="highlighted && 'ring-1 ring-inset ring-n-accent/50'"
    :aria-label="`${model.name} architecture comparison viewport`"
    @pointerenter="emit('hover', model.id)"
    @pointerleave="emit('hover', null)"
  >
    <div ref="containerRef" class="h-full w-full"></div>

    <!-- Minimal non-intrusive corner label (zero vertical space consumed) -->
    <div
      class="pointer-events-none absolute left-2.5 top-2 z-10 flex items-center gap-1.5 rounded-md border border-n-border/70 bg-n-bg/80 px-2 py-0.5 text-[11.5px] backdrop-blur-sm"
    >
      <span class="font-mono text-[10.5px] text-n-muted">#{{ index + 1 }}</span>
      <span class="font-semibold text-n-text">{{ model.name }}</span>
    </div>

    <div
      v-if="webglError"
      class="absolute inset-0 grid place-items-center bg-n-canvas/95 p-4 text-center text-[12.5px] text-n-muted"
    >
      {{ webglError }}
    </div>
  </section>
</template>
