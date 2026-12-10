<script setup lang="ts">
import { watch } from 'vue'
import { useRoute, navigateTo } from '#app'
import VisualizerWorkspace from '~/components/VisualizerWorkspace.vue'
import { DEFAULT_MODEL, getModelBySlug, getModelSlug } from '~/models/registry'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

const route = useRoute()
const store = useVisualizerStore()

async function syncModelFromRoute(rawParam: string | string[] | undefined) {
  const slug = Array.isArray(rawParam) ? rawParam[0] : rawParam
  const model = slug ? getModelBySlug(slug) : undefined

  if (!model || model.status !== 'available') {
    await navigateTo(`/${getModelSlug(DEFAULT_MODEL.id)}`, { replace: true })
    return
  }

  if (store.activeModelId !== model.id) {
    store.setModel(model.id)
  }

  const canonical = getModelSlug(model.id)
  if (slug !== canonical) {
    await navigateTo(`/${canonical}`, { replace: true })
  }
}

await syncModelFromRoute(route.params.model)

watch(
  () => route.params.model,
  next => {
    void syncModelFromRoute(next)
  }
)
</script>

<template>
  <VisualizerWorkspace />
</template>
