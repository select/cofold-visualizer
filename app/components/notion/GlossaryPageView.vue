<script setup lang="ts">
import { computed, ref } from 'vue'
import GlossaryText from '~/components/notion/GlossaryText.vue'
import SubcomponentVisual from '~/components/notion/visuals/SubcomponentVisual.vue'
import {
  GLOSSARY_ENTRIES,
  getGlossaryEntryById,
  type GlossaryCategory,
  type GlossaryEntry,
} from '~/models/glossary'
import { useVisualizerStore } from '~/stores/useVisualizerStore'
import type { TensorBlock3D } from '~/types/architecture'

const store = useVisualizerStore()

const searchQuery = ref('')
const activeCategory = ref<'all' | GlossaryCategory>('all')

const categories: Array<{ id: 'all' | GlossaryCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'math', label: 'Math' },
  { id: 'metrics', label: 'Metrics' },
  { id: 'biology', label: 'Biology' },
  { id: 'systems', label: 'Systems' },
]

const categoryBadgeClass: Record<GlossaryCategory, string> = {
  architecture: 'bg-[#e7f3f8] text-[#337ea9] dark:bg-[#1c2930] dark:text-[#5aa6d1]',
  math: 'bg-[#f6f3f9] text-[#9065b0] dark:bg-[#27222e] dark:text-[#b18bd0]',
  metrics: 'bg-[#edf3ec] text-[#448361] dark:bg-[#1e2921] dark:text-[#6aae86]',
  biology: 'bg-[#fbf3db] text-[#cb912f] dark:bg-[#2e281d] dark:text-[#d9a74a]',
  systems: 'bg-[var(--n-callout-neutral)] text-n-muted',
}

function categoryLabel(cat: GlossaryCategory): string {
  return cat.charAt(0).toUpperCase() + cat.slice(1)
}

const activeEntry = computed<GlossaryEntry | null>(() => {
  const id = store.activeGlossaryTermId
  if (!id || id === 'index') return null
  return getGlossaryEntryById(id)
})

const blockById = computed(() => {
  const map = new Map<string, TensorBlock3D>()
  for (const b of store.activeModel.blocks) {
    map.set(b.id, b)
  }
  return map
})

const usedInBlocks = computed<TensorBlock3D[]>(() => {
  if (!activeEntry.value?.usedInBlockIds?.length) return []
  return activeEntry.value.usedInBlockIds
    .map(id => blockById.value.get(id))
    .filter((b): b is TensorBlock3D => Boolean(b))
})

const relatedEntries = computed<GlossaryEntry[]>(() => {
  if (!activeEntry.value?.relatedTerms?.length) return []
  return activeEntry.value.relatedTerms
    .map(id => getGlossaryEntryById(id))
    .filter((e): e is GlossaryEntry => Boolean(e))
})

const filteredEntries = computed<GlossaryEntry[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return GLOSSARY_ENTRIES.filter(entry => {
    if (activeCategory.value !== 'all' && entry.category !== activeCategory.value) {
      return false
    }
    if (!q) return true
    return (
      entry.term.toLowerCase().includes(q) ||
      entry.fullName.toLowerCase().includes(q) ||
      entry.summary.toLowerCase().includes(q) ||
      (entry.aliases?.some(a => a.toLowerCase().includes(q)) ?? false)
    )
  }).sort((a, b) => a.term.localeCompare(b.term))
})
</script>

<template>
  <!-- ============ SINGLE TERM PAGE ============ -->
  <div v-if="activeEntry">
    <!-- Breadcrumb bar -->
    <div class="mb-6 flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border border-n-border px-2.5 py-1 text-[12px] text-n-muted transition-colors hover:bg-n-hover hover:text-n-text"
        @click="store.closeGlossary()"
      >
        <span class="i-lucide-arrow-left h-3.5 w-3.5"></span>
        <span>Back</span>
      </button>
      <button
        type="button"
        class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] text-n-faint transition-colors hover:bg-n-hover hover:text-n-text"
        @click="store.openGlossary('index')"
      >
        <span>· All terms</span>
      </button>
    </div>

    <!-- Header -->
    <div class="mb-3 flex items-center gap-2">
      <span
        class="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium"
        :class="categoryBadgeClass[activeEntry.category]"
      >
        {{ categoryLabel(activeEntry.category) }}
      </span>
      <span v-if="activeEntry.aliases?.length" class="n-mono text-[11.5px] text-n-faint">
        also: {{ activeEntry.aliases.join(', ') }}
      </span>
    </div>

    <h1 class="text-[32px] font-bold leading-[1.2] tracking-[-0.01em] text-n-text">
      {{ activeEntry.term }}
    </h1>
    <p class="mt-1.5 text-[15px] text-n-muted">
      {{ activeEntry.fullName }}
    </p>

    <!-- Summary -->
    <p class="mt-6 text-[16px] leading-[1.7] text-n-text">
      <GlossaryText :text="activeEntry.summary" />
    </p>

    <!-- Why this model uses it -->
    <div v-if="activeEntry.whyItMatters" class="n-callout mt-6" data-tone="blue">
      <span
        class="i-lucide-sparkles mt-[2px] h-5 w-5 shrink-0 text-[#337ea9] dark:text-[#5aa6d1]"
      ></span>
      <div class="min-w-0 flex-1">
        <p class="mb-0.5 text-[12px] font-semibold uppercase tracking-wide text-n-muted">
          Why {{ store.activeModel.name }} uses it
        </p>
        <p class="text-[15px] leading-[1.6] text-n-text">
          <GlossaryText :text="activeEntry.whyItMatters" />
        </p>
      </div>
    </div>

    <!-- Formula -->
    <div
      v-if="activeEntry.formula"
      class="mt-5 overflow-x-auto rounded-md border border-n-border bg-[var(--n-callout-neutral)] px-5 py-4"
    >
      <p class="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-n-faint">Equation</p>
      <code class="n-mono block whitespace-pre-wrap break-words text-[13.5px] text-n-text">{{
        activeEntry.formula
      }}</code>
    </div>

    <!-- Visualization -->
    <SubcomponentVisual
      v-if="activeEntry.visual"
      :visual="activeEntry.visual"
      :active-code-ref-key="activeEntry.visualActiveKey"
    />

    <!-- Where it's used in the active model -->
    <template v-if="usedInBlocks.length">
      <h3 class="mt-8 flex items-center gap-2 text-[16px] font-semibold text-n-text">
        Where it's used in {{ store.activeModel.name }}
        <span class="text-[12px] font-normal text-n-faint">click to inspect in 3D</span>
      </h3>
      <div class="mt-2.5 flex flex-wrap gap-1.5">
        <button
          v-for="b in usedInBlocks"
          :key="b.id"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-md border border-n-border px-2.5 py-1 text-[13px] text-n-text transition-colors hover:bg-n-hover"
          :title="b.shape"
          @click="store.selectBlock(b.id)"
          @mouseenter="store.hoverBlock(b.id)"
          @mouseleave="store.hoverBlock(null)"
        >
          <span class="h-2 w-2 rounded-sm" :style="{ backgroundColor: b.color }"></span>
          {{ b.shortLabel }}
        </button>
      </div>
    </template>

    <!-- Related terms -->
    <template v-if="relatedEntries.length">
      <h3 class="mt-8 text-[16px] font-semibold text-n-text">Related terms</h3>
      <div class="mt-2.5 flex flex-wrap gap-1.5">
        <button
          v-for="rel in relatedEntries"
          :key="rel.id"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-md border border-n-border bg-[var(--n-callout-neutral)] px-2.5 py-1 text-[13px] text-n-text transition-colors hover:bg-n-hover"
          @click="store.openGlossary(rel.id)"
        >
          <span class="n-mono font-semibold">{{ rel.term }}</span>
          <span class="text-[12px] text-n-muted">· {{ rel.fullName }}</span>
        </button>
      </div>
    </template>

    <!-- Further reading -->
    <template v-if="activeEntry.references?.length">
      <h3 class="mt-8 text-[14px] font-semibold text-n-muted">Further reading</h3>
      <ul class="mt-1.5 space-y-1">
        <li v-for="refItem in activeEntry.references" :key="refItem.url">
          <a
            :href="refItem.url"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 text-[13.5px] text-n-text underline decoration-n-border underline-offset-3 hover:decoration-n-muted"
          >
            <span class="i-lucide-book-open h-3.5 w-3.5 shrink-0 text-n-muted"></span>
            <span>{{ refItem.label }}</span>
            <span class="i-lucide-arrow-up-right h-3.5 w-3.5 shrink-0 text-n-muted"></span>
          </a>
        </li>
      </ul>
    </template>
  </div>

  <!-- ============ GLOSSARY INDEX PAGE ============ -->
  <div v-else>
    <button
      type="button"
      class="mb-6 inline-flex items-center gap-1.5 rounded-full border border-n-border px-2.5 py-1 text-[12px] text-n-muted transition-colors hover:bg-n-hover hover:text-n-text"
      @click="store.closeGlossary()"
    >
      <span class="i-lucide-arrow-left h-3.5 w-3.5"></span>
      <span>Back</span>
    </button>

    <div class="mb-3 grid h-[52px] w-[52px] place-items-center rounded-lg bg-n-hover">
      <span class="i-lucide-book-a h-7 w-7 text-n-text"></span>
    </div>
    <h1 class="text-[32px] font-bold leading-[1.2] tracking-[-0.01em] text-n-text">
      Glossary &amp; Abbreviations
    </h1>
    <p class="mt-1.5 text-[15px] text-n-muted">
      Plain-English reference for {{ GLOSSARY_ENTRIES.length }} architecture, math, confidence, and
      bioinformatics terms used across {{ store.activeModel.name }}.
    </p>

    <!-- Search & category filter -->
    <div class="mt-6 space-y-3">
      <div class="relative">
        <span
          class="i-lucide-search pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-n-faint"
        ></span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Filter terms (e.g. SwiGLU, Distogram, PAE, SE(3)…)"
          aria-label="Filter glossary terms"
          class="w-full rounded-md border border-n-border bg-n-bg py-2 pl-9 pr-3 text-[13.5px] text-n-text placeholder:text-n-faint focus:border-n-accent focus:outline-none"
        />
      </div>

      <div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors"
          :class="
            activeCategory === cat.id
              ? 'border-[#337ea9] bg-[#337ea9]/12 text-n-text dark:border-[#5aa6d1] dark:bg-[#5aa6d1]/15'
              : 'border-n-border bg-n-bg text-n-muted hover:bg-n-hover hover:text-n-text'
          "
          @click="activeCategory = cat.id"
        >
          {{ cat.label }}
        </button>
      </div>
    </div>

    <!-- Term list -->
    <div
      v-if="filteredEntries.length"
      class="mt-5 divide-y divide-n-border overflow-hidden rounded-lg border border-n-border"
    >
      <button
        v-for="entry in filteredEntries"
        :key="entry.id"
        type="button"
        class="flex w-full items-start gap-3 bg-n-bg px-4 py-3 text-left transition-colors hover:bg-n-hover"
        @click="store.openGlossary(entry.id)"
      >
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="n-mono text-[13.5px] font-semibold text-n-text">{{ entry.term }}</span>
            <span class="text-[13px] font-medium text-n-muted">{{ entry.fullName }}</span>
            <span
              class="inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium"
              :class="categoryBadgeClass[entry.category]"
            >
              {{ categoryLabel(entry.category) }}
            </span>
            <span
              v-if="entry.visual"
              class="n-pill !h-[18px] !gap-1 !px-1.5 !text-[10.5px]"
              title="Includes interactive diagram"
            >
              <span class="i-lucide-sparkles h-3 w-3"></span>
              Diagram
            </span>
          </div>
          <p class="mt-1 line-clamp-1 text-[12.5px] text-n-muted">
            {{ entry.summary }}
          </p>
        </div>
        <span class="i-lucide-chevron-right mt-1 h-4 w-4 shrink-0 text-n-faint"></span>
      </button>
    </div>

    <div
      v-else
      class="mt-6 rounded-lg border border-dashed border-n-border px-4 py-8 text-center text-[13.5px] text-n-muted"
    >
      No glossary terms match “{{ searchQuery }}”.
    </div>
  </div>
</template>
