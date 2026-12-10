<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SceneEngine } from '~/engine/SceneEngine'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

const store = useVisualizerStore()
const containerRef = ref<HTMLElement | null>(null)
const webglError = ref<string | null>(null)

let engine: SceneEngine | null = null
let resizeObserver: ResizeObserver | null = null

function syncStepCameraAndFocus() {
  if (!engine) return
  if (store.viewMode === 'canvas') {
    engine.setFocus([], [])
    return
  }
  const step = store.activeStep
  if (!step) return
  engine.setFocus(step.focusBlockIds, step.highlightEdgeIds)
  engine.focusStep(step)
}

function handlePointerMove(e: PointerEvent) {
  const el = containerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  store.setHoverPointer({
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  })
}

function handlePointerLeave() {
  store.setHoverPointer(null)
}

onMounted(() => {
  const el = containerRef.value
  if (!el) return

  try {
    engine = new SceneEngine(el, {
      onSelectBlock: blockId => store.selectBlock(blockId),
      onHoverBlock: blockId => store.hoverBlock(blockId),
      onSelectInputSource: inputSourceId => store.selectInputSource(inputSourceId),
      onHoverInputSource: inputSourceId => store.hoverInputSource(inputSourceId),
      onSelectOutput: outputId => store.selectOutput(outputId),
      onHoverOutput: outputId => store.hoverOutput(outputId),
      onSelectSubcomponent: meta => store.selectSubcomponent(meta),
      onHoverSubcomponent: meta => store.hoverSubcomponent(meta),
      onDoubleClickBlock: blockId => {
        if (blockId) store.toggleBlockExpanded(blockId)
      },
      onBackgroundClick: () => {
        const wasInspecting = Boolean(
          store.selectedBlockId ||
          store.selectedSubcomponent ||
          store.selectedInputSourceId ||
          store.selectedOutputId
        )
        store.selectBlock(null)
        store.selectInputSource(null)
        store.selectOutput(null)
        if (!wasInspecting && store.activeStepIndex > 0) {
          store.goToStep(0)
        }
      },
      onToggleStackMulti: (blockId, multi) => {
        store.setBlockStackMulti(blockId, multi)
      },
      onOverviewPauseChange: (remaining, total) => {
        store.setOverviewPauseProgress(total > 0 && remaining > 0 ? remaining / total : 0)
      },
    })
  } catch (err) {
    webglError.value =
      err instanceof Error ? err.message : 'WebGL2 is unavailable in this browser environment.'
    return
  }

  engine.setTheme(store.theme)
  engine.setModel(store.activeModel)
  engine.setCifText(store.cifText)
  engine.setTemplateCifText(store.templateCifText)
  engine.setFlowPlaying(store.isFlowPlaying)
  engine.setRecycleCycle(store.recycleCycle)
  engine.setSelectedBlock(store.selectedBlockId)
  engine.setSelectedSubcomponent(store.selectedSubcomponent)
  engine.setExpandedBlocks(store.expandedBlockIds)
  engine.setExpandedStackBlocks(store.expandedStackBlockIds)
  engine.setDocsOpen(store.viewMode !== 'canvas')
  syncStepCameraAndFocus()

  resizeObserver = new ResizeObserver(() => {
    engine?.resize()
  })
  resizeObserver.observe(el)
})

watch(
  () => store.activeModel,
  model => {
    engine?.setModel(model)
    syncStepCameraAndFocus()
  }
)

watch(
  () => store.activeStep,
  () => {
    syncStepCameraAndFocus()
  }
)

watch(
  () => store.cameraResetNonce,
  () => {
    syncStepCameraAndFocus()
  }
)

watch(
  () => store.viewMode,
  mode => {
    engine?.setDocsOpen(mode !== 'canvas')
    if (mode === 'canvas') {
      engine?.setFocus([], [])
    } else {
      const step = store.activeStep
      if (step) {
        engine?.setFocus(step.focusBlockIds, step.highlightEdgeIds)
      }
    }
  }
)

watch(
  () => store.expandedBlockIds,
  ids => {
    engine?.setExpandedBlocks(ids)
  },
  { deep: true }
)

watch(
  () => store.selectedBlockId,
  id => {
    engine?.setSelectedBlock(id)
    if (id) {
      engine?.focusBlock(id)
    } else if (!store.selectedInputSourceId && !store.selectedOutputId && store.activeStep) {
      engine?.focusStep(store.activeStep)
    }
  }
)

watch(
  () => store.selectedInputSource,
  src => {
    engine?.setSelectedInputSource(src?.id ?? null)
    if (src) {
      engine?.focusBlock(src.targetBlockId)
    } else if (!store.selectedBlockId && !store.selectedOutputId && store.activeStep) {
      engine?.focusStep(store.activeStep)
    }
  }
)

watch(
  () => store.selectedOutput,
  out => {
    engine?.setSelectedOutput(out?.id ?? null)
    if (out) {
      engine?.focusOutput(out.id)
    } else if (!store.selectedBlockId && !store.selectedInputSourceId && store.activeStep) {
      engine?.focusStep(store.activeStep)
    }
  }
)

watch(
  () => store.expandedStackBlockIds,
  ids => {
    engine?.setExpandedStackBlocks(ids)
  }
)

watch(
  () => store.cifText,
  cifText => {
    engine?.setCifText(cifText)
  }
)

watch(
  () => store.templateCifText,
  cifText => {
    engine?.setTemplateCifText(cifText)
  }
)

watch(
  () => store.hoveredBlockId,
  id => {
    engine?.setHoveredBlock(id)
  }
)

watch(
  () => store.hoveredInputSourceId,
  id => {
    engine?.setHoveredInputSource(id)
  }
)

watch(
  () => store.hoveredOutputId,
  id => {
    engine?.setHoveredOutput(id)
  }
)

watch(
  () => store.selectedSubcomponent,
  meta => {
    engine?.setSelectedSubcomponent(meta)
  }
)

watch(
  () => store.hoveredSubcomponent,
  meta => {
    engine?.setHoveredSubcomponent(meta)
  }
)

watch(
  () => store.theme,
  theme => {
    engine?.setTheme(theme)
  }
)

watch(
  () => store.isFlowPlaying,
  playing => {
    engine?.setFlowPlaying(playing)
  }
)

watch(
  () => store.recycleCycle,
  cycle => {
    engine?.setRecycleCycle(cycle)
  }
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  engine?.dispose()
  engine = null
  store.setOverviewPauseProgress(0)
})
</script>

<template>
  <div
    class="relative h-full w-full overflow-hidden"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <div ref="containerRef" class="h-full w-full"></div>

    <div
      v-if="webglError"
      class="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-n-canvas"
    >
      <div class="max-w-md space-y-2 rounded-lg border border-n-border bg-n-bg p-6">
        <p class="text-sm font-semibold text-n-text">3D Viewport Unavailable</p>
        <p class="text-xs text-n-muted">
          {{ webglError }}
        </p>
      </div>
    </div>
  </div>
</template>
