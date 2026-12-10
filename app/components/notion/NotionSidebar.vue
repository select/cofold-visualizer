<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { navigateTo, useRuntimeConfig } from '#app'
import { GLOSSARY_ENTRIES, type GlossaryCategory, type GlossaryEntry } from '~/models/glossary'
import { MODELS, getModelSlug } from '~/models/registry'
import { useVisualizerStore } from '~/stores/useVisualizerStore'
import type { WalkthroughStep } from '~/types/architecture'

const emit = defineEmits<{ navigate: [] }>()

const store = useVisualizerStore()
const logoSrc = `${useRuntimeConfig().app.baseURL}logo.svg`

const isMac = ref(true)
onMounted(() => {
  isMac.value = /Mac|iPhone|iPad/.test(navigator.userAgent)
})

const groups = computed(() => {
  const map = new Map<string, WalkthroughStep[]>()
  for (const step of store.activeModel.steps) {
    const list = map.get(step.chapterGroup) ?? []
    list.push(step)
    map.set(step.chapterGroup, list)
  }
  return [...map.entries()].map(([name, steps]) => ({ name, steps }))
})

const GLOSSARY_CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  architecture: 'Architecture',
  math: 'Math & Diffusion',
  metrics: 'Metrics & Outputs',
  biology: 'Biology & Inputs',
  systems: 'Systems & Kernels',
}

const glossaryGroups = computed(() => {
  const order: GlossaryCategory[] = ['architecture', 'math', 'metrics', 'biology', 'systems']
  const map = new Map<GlossaryCategory, GlossaryEntry[]>()
  for (const cat of order) map.set(cat, [])
  for (const entry of GLOSSARY_ENTRIES) {
    map.get(entry.category)?.push(entry)
  }
  return order
    .map(cat => ({ category: cat, label: GLOSSARY_CATEGORY_LABELS[cat], entries: map.get(cat)! }))
    .filter(g => g.entries.length > 0)
})

const collapsedGroups = reactive<Record<string, boolean>>({})
const collapsedGlossaryGroups = reactive<Record<string, boolean>>({})
const modelsOpen = ref(true)
const chaptersOpen = ref(true)
const blocksOpen = ref(false)
const glossaryOpen = ref(false)

const isCompareMode = computed(() => store.viewMode === 'compare')

function compareHash(): string {
  return `#${store.compareModels.map(m => getModelSlug(m.id)).join(',')}`
}

function selectModel(id: string, available: boolean, event?: MouseEvent) {
  if (!available) return
  if (event?.shiftKey) {
    store.selectCompareRange(id)
    if (store.viewMode === 'compare') {
      void navigateTo({ path: '/compare', hash: compareHash() })
    }
    return
  }
  if (event?.ctrlKey || event?.metaKey) {
    store.toggleCompareModel(id)
    if (store.viewMode === 'compare') {
      void navigateTo({ path: '/compare', hash: compareHash() })
    }
    return
  }
  store.setModel(id)
  if (store.viewMode === 'compare') store.setViewMode('split')
  void navigateTo(`/${getModelSlug(id)}`)
}

function isModelHighlighted(id: string): boolean {
  if (store.viewMode === 'compare') {
    return store.compareSelectedIds.includes(id)
  }
  return id === store.activeModelId
}

function openStep(index: number) {
  store.goToStep(index)
  if (store.viewMode === 'canvas') store.setViewMode('split')
  emit('navigate')
}

function inspectBlock(id: string) {
  store.selectBlock(id)
  if (store.viewMode === 'canvas') store.setViewMode('split')
  emit('navigate')
}

function openGlossaryTerm(termId: string) {
  store.openGlossary(termId)
  if (store.viewMode === 'canvas') store.setViewMode('split')
  emit('navigate')
}
</script>

<template>
  <aside class="flex h-full w-[260px] flex-col bg-n-sidebar border-r border-n-border select-none">
    <!-- Workspace header -->
    <div class="flex items-center gap-2 px-3 pb-1 pt-2.5">
      <img :src="logoSrc" alt="Co-Fold Visualized" class="h-6 w-auto shrink-0" />
      <span class="truncate text-sm font-semibold text-n-text">Co-Fold Visualized</span>
    </div>

    <!-- Quick find -->
    <div class="px-2 pt-1">
      <button type="button" class="n-row w-full" @click="store.setCommandPaletteOpen(true)">
        <span class="i-lucide-search h-4 w-4"></span>
        <span class="text-[13px]">Search</span>
        <span class="ml-auto flex gap-0.5">
          <kbd class="n-kbd">{{ isMac ? '⌘' : 'Ctrl' }}</kbd>
          <kbd class="n-kbd">K</kbd>
        </span>
      </button>
    </div>

    <nav class="mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-4" aria-label="Walkthrough chapters">
      <!-- Models -->
      <button
        type="button"
        class="group flex w-full items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-n-muted hover:bg-n-hover"
        @click="modelsOpen = !modelsOpen"
      >
        <span>Models</span>
        <span class="ml-1 tabular-nums text-n-faint">{{ MODELS.length }}</span>
        <span class="ml-1.5 text-[10px] font-normal text-n-faint">· Ctrl/Shift compare</span>
        <span
          class="i-lucide-chevron-right ml-auto h-3 w-3 transition-transform"
          :class="[modelsOpen && 'rotate-90', !modelsOpen && 'opacity-0 group-hover:opacity-100']"
        ></span>
      </button>
      <div class="n-collapse mb-3" :data-open="modelsOpen">
        <div class="space-y-0.5 pt-0.5" role="listbox" aria-label="Folding models">
          <button
            v-for="model in MODELS"
            :key="model.id"
            type="button"
            role="option"
            :aria-selected="isModelHighlighted(model.id)"
            :aria-disabled="model.status !== 'available'"
            :title="
              model.status === 'available'
                ? 'Click to open · Ctrl/Cmd+Click or Shift+Click to compare'
                : 'Coming soon'
            "
            class="n-row w-full text-left transition-colors"
            :class="[
              isModelHighlighted(model.id)
                ? 'bg-[var(--n-callout-blue)] font-medium text-n-text ring-1 ring-inset ring-n-accent/30 hover:bg-[var(--n-callout-blue)]!'
                : '',
              model.status !== 'available' && 'cursor-default! opacity-60 hover:bg-transparent!',
            ]"
            @click="selectModel(model.id, model.status === 'available', $event)"
          >
            <span
              class="grid h-4 w-4 shrink-0 place-items-center rounded text-[10px] font-semibold"
              :class="
                isModelHighlighted(model.id)
                  ? 'bg-n-accent text-white'
                  : 'border border-n-border bg-n-bg text-n-text'
              "
            >
              {{ model.shortName.charAt(0) }}
            </span>
            <span class="min-w-0 flex-1 truncate text-[12.5px]">{{ model.name }}</span>
            <span
              class="n-pill shrink-0 !h-[17px] !px-1.5 !text-[10px]"
              :class="isModelHighlighted(model.id) && '!border-n-accent/35 !text-n-accent'"
              >{{ model.version.split('·')[0]?.trim() }}</span
            >
          </button>
        </div>
      </div>
      <!-- Chapters -->
      <button
        type="button"
        :disabled="isCompareMode"
        :title="isCompareMode ? 'Walkthrough is unavailable in compare mode' : undefined"
        class="group flex w-full items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-n-muted transition-opacity"
        :class="isCompareMode ? 'cursor-not-allowed opacity-45' : 'hover:bg-n-hover'"
        @click="!isCompareMode && (chaptersOpen = !chaptersOpen)"
      >
        <span>Walkthrough</span>
        <span class="ml-1 tabular-nums text-n-faint"
          >{{ store.activeStepIndex + 1 }}/{{ store.totalSteps }}</span
        >
        <span
          class="i-lucide-chevron-right ml-auto h-3 w-3 opacity-0 transition-transform group-hover:opacity-100"
          :class="chaptersOpen && !isCompareMode && 'rotate-90'"
        ></span>
      </button>

      <div class="n-collapse" :data-open="chaptersOpen && !isCompareMode">
        <div>
          <div v-for="group in groups" :key="group.name" class="mt-1">
            <button
              type="button"
              class="group flex w-full items-center gap-1 rounded px-2 py-[3px] text-left text-[12px] text-n-faint hover:bg-n-hover hover:text-n-muted"
              @click="collapsedGroups[group.name] = !collapsedGroups[group.name]"
            >
              <span
                class="i-lucide-chevron-right h-3 w-3 shrink-0 transition-transform duration-150"
                :class="!collapsedGroups[group.name] && 'rotate-90'"
              ></span>
              <span class="truncate">{{ group.name }}</span>
            </button>
            <div class="n-collapse" :data-open="!collapsedGroups[group.name]">
              <ul>
                <li v-for="step in group.steps" :key="step.id">
                  <button
                    type="button"
                    class="n-row w-full pl-5 text-left"
                    :data-active="step.index === store.activeStepIndex && !store.selectedBlockId"
                    :aria-current="step.index === store.activeStepIndex ? 'step' : undefined"
                    @click="openStep(step.index)"
                  >
                    <span :class="step.icon" class="h-4 w-4 shrink-0 opacity-80"></span>
                    <span class="min-w-0 flex-1 truncate text-[13px]">{{ step.title }}</span>
                    <span
                      v-if="step.index < store.activeStepIndex"
                      class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4dab9a]"
                      title="Visited"
                    ></span>
                    <span class="w-4 shrink-0 text-right text-[11px] tabular-nums text-n-faint">{{
                      step.index + 1
                    }}</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <!-- Architecture blocks -->
      <button
        type="button"
        :disabled="isCompareMode"
        :title="isCompareMode ? 'Architecture blocks are unavailable in compare mode' : undefined"
        class="group mt-4 flex w-full items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-n-muted transition-opacity"
        :class="isCompareMode ? 'cursor-not-allowed opacity-45' : 'hover:bg-n-hover'"
        @click="!isCompareMode && (blocksOpen = !blocksOpen)"
      >
        <span>Architecture blocks</span>
        <span class="ml-1 tabular-nums text-n-faint">{{ store.activeModel.blocks.length }}</span>
        <span
          class="i-lucide-chevron-right ml-auto h-3 w-3 transition-transform"
          :class="[
            blocksOpen && !isCompareMode && 'rotate-90',
            (!blocksOpen || isCompareMode) && 'opacity-0 group-hover:opacity-100',
          ]"
        ></span>
      </button>
      <div class="n-collapse" :data-open="blocksOpen && !isCompareMode">
        <ul>
          <li
            v-for="block in store.activeModel.blocks"
            :key="block.id"
            class="flex items-center gap-0.5"
          >
            <button
              type="button"
              class="n-row min-w-0 flex-1 text-left"
              :data-active="store.selectedBlockId === block.id"
              :title="`${block.label} · ${block.shape}`"
              @click="inspectBlock(block.id)"
              @mouseenter="store.hoverBlock(block.id)"
              @mouseleave="store.hoverBlock(null)"
            >
              <span
                class="h-2 w-2 shrink-0 rounded-sm"
                :style="{ backgroundColor: block.color }"
              ></span>
              <span class="min-w-0 flex-1 truncate text-[13px]">{{ block.shortLabel }}</span>
              <span class="text-[10px] text-n-faint">{{ block.category }}</span>
            </button>
            <button
              v-if="block.detailedSpec"
              type="button"
              class="flex h-7 w-6 shrink-0 items-center justify-center rounded transition-colors hover:bg-n-hover"
              :class="
                store.isBlockExpanded(block.id)
                  ? 'bg-n-active text-n-text'
                  : 'text-n-faint hover:text-n-text'
              "
              :title="
                store.isBlockExpanded(block.id)
                  ? `Simplify ${block.shortLabel}`
                  : `Expand ${block.shortLabel} internals`
              "
              :aria-label="
                store.isBlockExpanded(block.id)
                  ? `Simplify ${block.shortLabel}`
                  : `Expand ${block.shortLabel} internals`
              "
              @click.stop="store.toggleBlockExpanded(block.id)"
            >
              <span
                :class="store.isBlockExpanded(block.id) ? 'i-lucide-cpu' : 'i-lucide-layers'"
                class="h-3.5 w-3.5"
              ></span>
            </button>
          </li>
        </ul>
      </div>

      <!-- Glossary -->
      <button
        type="button"
        :disabled="isCompareMode"
        :title="isCompareMode ? 'Glossary is unavailable in compare mode' : undefined"
        class="group mt-4 flex w-full items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-n-muted transition-opacity"
        :class="isCompareMode ? 'cursor-not-allowed opacity-45' : 'hover:bg-n-hover'"
        @click="!isCompareMode && (glossaryOpen = !glossaryOpen)"
      >
        <span>Glossary</span>
        <span class="ml-1 tabular-nums text-n-faint">{{ GLOSSARY_ENTRIES.length }}</span>
        <span
          class="i-lucide-chevron-right ml-auto h-3 w-3 transition-transform"
          :class="[
            glossaryOpen && !isCompareMode && 'rotate-90',
            (!glossaryOpen || isCompareMode) && 'opacity-0 group-hover:opacity-100',
          ]"
        ></span>
      </button>
      <div class="n-collapse" :data-open="glossaryOpen && !isCompareMode">
        <div>
          <button
            type="button"
            class="n-row mt-0.5 w-full text-left"
            :data-active="store.activeGlossaryTermId === 'index'"
            @click="openGlossaryTerm('index')"
          >
            <span class="i-lucide-book-a h-4 w-4 shrink-0 opacity-80"></span>
            <span class="truncate text-[13px]">All Terms &amp; Abbreviations</span>
          </button>

          <div v-for="gGroup in glossaryGroups" :key="gGroup.category" class="mt-1">
            <button
              type="button"
              class="group flex w-full items-center gap-1 rounded px-2 py-[3px] text-left text-[12px] text-n-faint hover:bg-n-hover hover:text-n-muted"
              @click="
                collapsedGlossaryGroups[gGroup.category] = !collapsedGlossaryGroups[gGroup.category]
              "
            >
              <span
                class="i-lucide-chevron-right h-3 w-3 shrink-0 transition-transform duration-150"
                :class="!collapsedGlossaryGroups[gGroup.category] && 'rotate-90'"
              ></span>
              <span class="truncate">{{ gGroup.label }}</span>
              <span class="ml-auto tabular-nums text-[10.5px] text-n-faint">{{
                gGroup.entries.length
              }}</span>
            </button>
            <div class="n-collapse" :data-open="!collapsedGlossaryGroups[gGroup.category]">
              <ul>
                <li v-for="entry in gGroup.entries" :key="entry.id">
                  <button
                    type="button"
                    class="n-row w-full pl-5 text-left"
                    :data-active="store.activeGlossaryTermId === entry.id"
                    :title="entry.fullName"
                    @click="openGlossaryTerm(entry.id)"
                  >
                    <span class="min-w-0 flex-1 truncate text-[12.5px]">{{ entry.term }}</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </nav>

    <!-- Footer -->
    <div class="border-t border-n-border px-2 py-2">
      <a
        :href="store.activeModel.repoUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="n-row text-[13px]"
      >
        <span class="i-mdi-github h-4 w-4"></span>
        <span class="truncate">OF3 GitHub</span>
        <span class="i-lucide-arrow-up-right ml-auto h-3.5 w-3.5 text-n-faint"></span>
      </a>
      <template v-if="store.activeModel.papers?.length">
        <a
          v-for="paper in store.activeModel.papers"
          :key="paper.url"
          :href="paper.url"
          target="_blank"
          rel="noopener noreferrer"
          class="n-row text-[13px]"
        >
          <span class="i-lucide-file-text h-4 w-4"></span>
          <span class="truncate">{{ paper.label }}</span>
          <span class="i-lucide-arrow-up-right ml-auto h-3.5 w-3.5 text-n-faint"></span>
        </a>
      </template>
      <a
        v-else
        :href="store.activeModel.paperUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="n-row text-[13px]"
      >
        <span class="i-lucide-file-text h-4 w-4"></span>
        <span class="truncate">Read the paper</span>
        <span class="i-lucide-arrow-up-right ml-auto h-3.5 w-3.5 text-n-faint"></span>
      </a>
      <a
        href="https://bbycroft.net/llm"
        target="_blank"
        rel="noopener noreferrer"
        class="n-row text-[13px]"
      >
        <span class="i-lucide-sparkles h-4 w-4"></span>
        <span class="truncate">Inspired by llm-viz</span>
        <span class="i-lucide-arrow-up-right ml-auto h-3.5 w-3.5 text-n-faint"></span>
      </a>
      <a
        href="https://www.apheris.com/apherisfold"
        target="_blank"
        rel="noopener noreferrer"
        class="n-row text-[13px]"
      >
        <span class="i-lucide-globe h-4 w-4"></span>
        <span class="truncate">Apheris</span>
        <span class="i-lucide-arrow-up-right ml-auto h-3.5 w-3.5 text-n-faint"></span>
      </a>
    </div>
  </aside>
</template>
