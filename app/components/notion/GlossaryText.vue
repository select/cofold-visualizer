<script setup lang="ts">
import { computed } from 'vue'
import { segmentGlossaryText } from '~/models/glossary'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

const props = withDefaults(
  defineProps<{
    text: string
    onlyFirst?: boolean
  }>(),
  {
    onlyFirst: true,
  }
)

const store = useVisualizerStore()

const segments = computed(() => segmentGlossaryText(props.text, { onlyFirst: props.onlyFirst }))
</script>

<template>
  <span>
    <template v-for="(seg, idx) in segments" :key="idx">
      <button
        v-if="seg.entry"
        type="button"
        class="inline cursor-pointer border-0 bg-transparent p-0 text-left font-inherit text-inherit underline decoration-dotted decoration-n-faint/80 underline-offset-3 transition-colors hover:text-n-text hover:decoration-n-text"
        :title="`${seg.entry.fullName} — click to open glossary page`"
        @click.stop="store.openGlossary(seg.entry.id)"
      >
        {{ seg.text }}
      </button>
      <template v-else>{{ seg.text }}</template>
    </template>
  </span>
</template>
