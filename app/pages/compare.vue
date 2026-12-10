<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useRoute } from '#app'
import VisualizerWorkspace from '~/components/VisualizerWorkspace.vue'
import { getModelBySlug, getModelSlug } from '~/models/registry'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

const route = useRoute()
const store = useVisualizerStore()

function buildCompareHash(): string {
  return `#${store.compareModels.map(m => getModelSlug(m.id)).join(',')}`
}

function parseCompareHash(hash: string): string[] {
  const raw = hash.replace(/^#/, '').trim()
  if (!raw) return []
  return raw
    .split(',')
    .map(part => getModelBySlug(part)?.id)
    .filter((id): id is string => Boolean(id))
}

function syncFromHash(hash: string) {
  const ids = parseCompareHash(hash)
  if (ids.length >= 2) {
    store.setCompareModels(ids)
  } else {
    store.selectAllCompareModels()
    store.setViewMode('compare')
  }
}

function writeHash(nextHash: string) {
  if (!import.meta.client) return
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, '', `/compare${nextHash}`)
  }
}

if (import.meta.client) {
  syncFromHash(window.location.hash || route.hash)
} else {
  store.setViewMode('compare')
}

onMounted(() => {
  syncFromHash(window.location.hash || route.hash)
  writeHash(buildCompareHash())
})

watch(
  () => route.hash,
  nextHash => {
    if (!import.meta.client || store.viewMode !== 'compare') return
    const expected = buildCompareHash()
    if (nextHash && nextHash !== expected) {
      syncFromHash(nextHash)
    }
  }
)

watch(
  () => [store.viewMode, store.compareModels.map(m => m.id).join(',')] as const,
  ([mode]) => {
    if (!import.meta.client || mode !== 'compare') return
    writeHash(buildCompareHash())
  }
)
</script>

<template>
  <VisualizerWorkspace />
</template>
