<script setup lang="ts">
import { computed, defineComponent, Fragment, h, type PropType } from 'vue'
import { parseMathFormula, type MathToken } from '~/utils/mathFormula'

const props = defineProps<{
  formula: string
  compact?: boolean
}>()

const tokens = computed(() => parseMathFormula(props.formula))

const MathTokens = defineComponent({
  name: 'MathTokens',
  props: {
    items: {
      type: Array as PropType<MathToken[]>,
      required: true,
    },
  },
  setup(p) {
    const renderList = (items: MathToken[]): ReturnType<typeof h>[] =>
      items.map((tok, idx) => {
        if (tok.type === 'sub') {
          return h(
            'sub',
            {
              key: idx,
              class: 'text-[0.74em] leading-none not-italic text-n-muted',
              style: { verticalAlign: '-0.22em' },
            },
            renderList(tok.children)
          )
        }
        if (tok.type === 'sup') {
          return h(
            'sup',
            {
              key: idx,
              class: 'text-[0.74em] leading-none not-italic text-n-muted',
              style: { verticalAlign: '0.42em' },
            },
            renderList(tok.children)
          )
        }
        if (tok.type === 'var') {
          return h('i', { key: idx, class: 'italic' }, tok.value)
        }
        if (tok.type === 'fn') {
          return h('span', { key: idx, class: 'not-italic font-medium' }, tok.value)
        }
        if (tok.type === 'op') {
          return h('span', { key: idx, class: 'not-italic text-n-muted' }, tok.value)
        }
        return h('span', { key: idx }, tok.value)
      })

    return () => h(Fragment, null, renderList(p.items))
  },
})
</script>

<template>
  <span
    class="math-formula block whitespace-pre-wrap break-words text-n-text"
    :class="compact ? 'text-[13.5px] leading-[1.6]' : 'text-[15.5px] leading-[1.75]'"
  >
    <MathTokens :items="tokens" />
  </span>
</template>

<style scoped>
.math-formula {
  font-family:
    'STIX Two Math', 'Cambria Math', 'Latin Modern Math', 'Georgia', 'Times New Roman', serif;
  letter-spacing: 0.01em;
}
</style>
