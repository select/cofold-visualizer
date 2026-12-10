<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { navigateTo } from '#app'
import { MODELS, getModelSlug } from '~/models/registry'
import { useVisualizerStore } from '~/stores/useVisualizerStore'
import type { VisualizerViewMode } from '~/stores/useVisualizerStore'

const store = useVisualizerStore()

const modelMenuOpen = ref(false)
const modelMenuRef = ref<HTMLElement | null>(null)
onClickOutside(modelMenuRef, () => {
  modelMenuOpen.value = false
})

function switchModel(id: string, available: boolean) {
  if (!available) return
  store.setModel(id)
  if (store.viewMode === 'compare') store.setViewMode(lastSingleMode.value)
  modelMenuOpen.value = false
  void navigateTo(`/${getModelSlug(id)}`)
}

const detailLevels: Array<{ id: 'simplified' | 'detailed'; label: string; icon: string }> = [
  { id: 'simplified', label: 'Simplified', icon: 'i-lucide-layers' },
  { id: 'detailed', label: 'All Detailed', icon: 'i-lucide-cpu' },
]

type SingleViewMode = Exclude<VisualizerViewMode, 'compare'>

const viewModes: Array<{ id: SingleViewMode; label: string; icon: string }> = [
  { id: 'split', label: 'Split', icon: 'i-lucide-columns-2' },
  { id: 'canvas', label: '3D Focus', icon: 'i-lucide-box' },
  { id: 'docs', label: 'Docs', icon: 'i-lucide-file-text' },
]

const lastSingleMode = ref<SingleViewMode>('split')

watch(
  () => store.viewMode,
  mode => {
    if (mode !== 'compare') {
      lastSingleMode.value = mode
    }
  },
  { immediate: true }
)

const leaf = computed(() => {
  if (store.viewMode === 'compare') {
    return {
      icon: 'i-lucide-rows-3',
      label: 'Compare All Models',
      color: null,
    }
  }
  if (store.selectedBlock) {
    return {
      icon: 'i-lucide-box',
      label: store.selectedBlock.label,
      color: store.selectedBlock.color,
    }
  }
  return {
    icon: store.activeStep?.icon ?? 'i-lucide-file',
    label: store.activeStep?.title ?? 'Untitled',
    color: null,
  }
})
</script>

<template>
  <header
    class="flex h-11 shrink-0 items-center gap-2 border-b border-n-border bg-n-bg px-2 sm:px-3"
  >
    <button
      type="button"
      class="n-btn n-btn-icon"
      :aria-label="store.sidebarOpen ? 'Close sidebar' : 'Open sidebar'"
      :title="store.sidebarOpen ? 'Close sidebar' : 'Open sidebar'"
      @click="store.toggleSidebar()"
    >
      <span
        :class="store.sidebarOpen ? 'i-lucide-panel-left-close' : 'i-lucide-panel-left-open'"
        class="h-4 w-4"
      ></span>
    </button>

    <nav class="flex min-w-0 flex-1 items-center text-[13px]" aria-label="Breadcrumb">
      <span class="hidden truncate rounded px-1.5 py-0.5 text-n-muted sm:inline">Co-Fold</span>
      <span class="hidden px-0.5 text-n-faint sm:inline">/</span>
      <div ref="modelMenuRef" class="relative hidden shrink-0 sm:block">
        <button
          type="button"
          class="flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-n-text hover:bg-n-hover"
          :aria-expanded="modelMenuOpen"
          aria-haspopup="listbox"
          title="Switch folding model"
          @click="modelMenuOpen = !modelMenuOpen"
        >
          <span>{{ store.activeModel.name }}</span>
          <span class="i-lucide-chevrons-up-down h-3 w-3 text-n-faint"></span>
        </button>

        <Transition name="n-pop">
          <div
            v-if="modelMenuOpen"
            class="n-surface-float absolute left-0 top-[calc(100%+4px)] z-40 w-[260px] p-1"
            role="listbox"
            aria-label="Switch folding model"
          >
            <p class="px-2 pb-1 pt-1 text-[11px] font-medium text-n-muted">Switch folding model</p>
            <button
              v-for="model in MODELS"
              :key="model.id"
              type="button"
              role="option"
              :aria-selected="model.id === store.activeModelId"
              :aria-disabled="model.status !== 'available'"
              class="n-row w-full text-left"
              :class="[
                model.id === store.activeModelId && 'bg-n-hover font-medium',
                model.status !== 'available' && 'cursor-default! opacity-70 hover:bg-transparent!',
              ]"
              @click="switchModel(model.id, model.status === 'available')"
            >
              <span
                class="grid h-5 w-5 shrink-0 place-items-center rounded border border-n-border bg-n-bg text-[10px] font-semibold text-n-text"
              >
                {{ model.shortName.charAt(0) }}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[12.5px] text-n-text">{{ model.name }}</span>
                <span class="block truncate text-[10.5px] text-n-muted">{{ model.tagline }}</span>
              </span>
              <span
                v-if="model.id === store.activeModelId"
                class="i-lucide-check h-3.5 w-3.5 shrink-0 text-n-text"
              ></span>
            </button>
          </div>
        </Transition>
      </div>
      <span class="hidden px-0.5 text-n-faint sm:inline">/</span>
      <template v-if="store.selectedBlock && store.activeStep">
        <button
          type="button"
          class="hidden max-w-[180px] shrink truncate rounded px-1.5 py-0.5 text-n-muted hover:bg-n-hover md:inline"
          @click="store.selectBlock(null)"
        >
          {{ store.activeStep.title }}
        </button>
        <span class="hidden px-0.5 text-n-faint md:inline">/</span>
      </template>
      <span class="flex min-w-0 items-center gap-1.5 rounded px-1.5 py-0.5 text-n-text">
        <span
          v-if="leaf.color"
          class="h-2 w-2 shrink-0 rounded-sm"
          :style="{ backgroundColor: leaf.color }"
        ></span>
        <span v-else :class="leaf.icon" class="h-3.5 w-3.5 shrink-0 text-n-muted"></span>
        <span class="truncate">{{ leaf.label }}</span>
      </span>
    </nav>

    <div class="hidden items-center gap-1.5 lg:flex">
      <div
        v-if="store.detailLevel === 'mixed'"
        class="flex items-center gap-1 rounded-md border border-n-border bg-n-hover/70 px-2 py-0.5 text-[11.5px] text-n-text"
      >
        <span class="i-lucide-cpu h-3 w-3 text-[#9333ea]"></span>
        <span class="tabular-nums font-medium">
          {{ store.expandedCount }} / {{ store.expandableBlockIds.length }} Detailed
        </span>
      </div>
      <div
        class="flex items-center rounded-md bg-n-hover p-0.5"
        role="radiogroup"
        aria-label="Detail level"
      >
        <button
          v-for="dl in detailLevels"
          :key="dl.id"
          type="button"
          role="radio"
          :aria-checked="store.detailLevel === dl.id"
          class="flex h-6 items-center gap-1.5 rounded px-2 text-[12px] transition-colors"
          :class="
            store.detailLevel === dl.id
              ? 'bg-n-bg text-n-text shadow-[0_1px_2px_rgba(15,15,15,0.1),0_0_0_1px_var(--n-border)]'
              : 'text-n-muted hover:text-n-text'
          "
          @click="store.setDetailLevel(dl.id)"
        >
          <span :class="dl.icon" class="h-3.5 w-3.5"></span>
          {{ dl.label }}
        </button>
      </div>
      <button
        v-if="store.detailLevel === 'detailed' && store.stackableBlockIds.length > 0"
        type="button"
        class="flex h-7 items-center gap-1.5 rounded-md border border-n-border bg-n-bg px-2 text-[12px] font-medium transition-colors"
        :class="
          store.allStacksExpanded
            ? 'border-n-accent/40 bg-[var(--n-callout-blue)] text-n-accent hover:bg-n-hover'
            : 'text-n-muted hover:bg-n-hover hover:text-n-text'
        "
        :aria-pressed="store.allStacksExpanded"
        :title="
          store.allStacksExpanded ? 'Retract all duplicated blocks' : 'Extend all duplicated blocks'
        "
        @click="store.toggleAllStacksMulti()"
      >
        <span
          :class="
            store.allStacksExpanded ? 'i-lucide-fold-horizontal' : 'i-lucide-unfold-horizontal'
          "
          class="h-3.5 w-3.5"
        ></span>
        {{ store.allStacksExpanded ? 'Retract Stacks' : 'Extend Stacks' }}
      </button>
    </div>

    <button
      type="button"
      class="n-btn n-btn-icon lg:hidden"
      :aria-label="
        store.detailLevel === 'detailed' ? 'Collapse all internals' : 'Expand all internals'
      "
      :title="store.detailLevel === 'detailed' ? 'Collapse all' : 'Expand all'"
      @click="store.toggleDetailLevel()"
    >
      <span
        :class="store.detailLevel !== 'simplified' ? 'i-lucide-cpu' : 'i-lucide-layers'"
        class="h-4 w-4"
      ></span>
    </button>

    <div class="mx-0.5 hidden h-4 w-px bg-n-border md:block"></div>

    <div
      class="hidden items-center rounded-md bg-n-hover p-0.5 md:flex"
      role="radiogroup"
      aria-label="View mode"
    >
      <button
        v-for="mode in viewModes"
        :key="mode.id"
        type="button"
        role="radio"
        :aria-checked="store.viewMode === mode.id"
        class="flex h-6 items-center gap-1.5 rounded px-2 text-[12px] transition-colors"
        :class="
          store.viewMode === mode.id
            ? 'bg-n-bg text-n-text shadow-[0_1px_2px_rgba(15,15,15,0.1),0_0_0_1px_var(--n-border)]'
            : 'text-n-muted hover:text-n-text'
        "
        @click="store.setViewMode(mode.id)"
      >
        <span :class="mode.icon" class="h-3.5 w-3.5"></span>
        {{ mode.label }}
      </button>
    </div>

    <button
      type="button"
      class="n-btn n-btn-icon md:hidden"
      aria-label="Cycle view mode"
      @click="
        store.setViewMode(
          store.viewMode === 'split' ? 'canvas' : store.viewMode === 'canvas' ? 'docs' : 'split'
        )
      "
    >
      <span
        :class="
          viewModes.find(
            m => m.id === (store.viewMode === 'compare' ? lastSingleMode : store.viewMode)
          )?.icon
        "
        class="h-4 w-4"
      ></span>
    </button>

    <div class="mx-0.5 hidden h-4 w-px bg-n-border sm:block"></div>

    <button
      type="button"
      class="n-btn n-btn-icon"
      :aria-label="store.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      :title="store.theme === 'dark' ? 'Light mode' : 'Dark mode'"
      @click="store.toggleTheme()"
    >
      <span
        :class="store.theme === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon'"
        class="h-4 w-4"
      ></span>
    </button>

    <a
      href="https://github.com/select/cofold-visualizer"
      target="_blank"
      rel="noopener noreferrer"
      class="n-btn n-btn-icon"
      aria-label="GitHub repository"
      title="GitHub repository"
    >
      <span class="i-mdi-github h-4 w-4"></span>
    </a>
  </header>
</template>
