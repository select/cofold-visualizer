<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import MathFormula from '~/components/notion/MathFormula.vue'
import { LAYERNORM_VARIANTS, type LayerNormVariantSpec } from '~/models/subcomponentDocs'

const props = defineProps<{
  activeCodeRefKey?: string
}>()

function variantIdForCodeRef(key?: string): string {
  switch (key) {
    case 'adaptive-layer-norm':
    case 'adaln-scale':
    case 'adaln-shift':
      return 'adaln'
    case 'conditioned-transition':
      return 'adaln-zero-gating'
    case 'tri-mul-outgoing':
    case 'tri-mul-incoming':
      return 'triton-fused-layernorm'
    default:
      return 'standard-layernorm'
  }
}

const selectedId = ref<string>(variantIdForCodeRef(props.activeCodeRefKey))

watch(
  () => props.activeCodeRefKey,
  key => {
    selectedId.value = variantIdForCodeRef(key)
  }
)

const activeVariant = computed<LayerNormVariantSpec>(
  () => LAYERNORM_VARIANTS.find(v => v.id === selectedId.value) ?? LAYERNORM_VARIANTS[0]!
)

const isAdaptiveMode = computed(
  () => selectedId.value === 'adaln' || selectedId.value === 'adaln-zero-gating'
)

const isZeroGateMode = computed(() => selectedId.value === 'adaln-zero-gating')

const shortTabLabel: Record<string, string> = {
  'standard-layernorm': 'Standard LN',
  'bias-free-layernorm': 'Scale-Only',
  'non-affine-layernorm': 'Param-Free',
  adaln: 'AdaLN',
  'adaln-zero-gating': 'AdaLN-Zero',
  'triton-fused-layernorm': 'Triton LN',
}
</script>

<template>
  <div class="mt-6 overflow-hidden rounded-lg border border-n-border bg-[var(--n-callout-neutral)]">
    <div class="border-b border-n-border px-4 py-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-[12px] font-semibold uppercase tracking-wide text-n-muted">
          LayerNorm Variants
        </span>
        <span class="n-mono text-[11px] text-n-faint">
          {{ activeVariant.file.split('/').pop() }}:L{{ activeVariant.startLine }}
        </span>
      </div>

      <!-- Interactive variant tabs -->
      <div class="mt-2.5 flex flex-wrap gap-1.5" role="tablist" aria-label="LayerNorm variants">
        <button
          v-for="variant in LAYERNORM_VARIANTS"
          :key="variant.id"
          type="button"
          role="tab"
          :aria-selected="selectedId === variant.id"
          class="rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors"
          :class="
            selectedId === variant.id
              ? 'border-[#337ea9] bg-[#337ea9]/12 text-n-text dark:border-[#5aa6d1] dark:bg-[#5aa6d1]/15'
              : 'border-n-border bg-n-bg/60 text-n-muted hover:bg-n-hover hover:text-n-text'
          "
          @click="selectedId = variant.id"
        >
          {{ shortTabLabel[variant.id] ?? variant.name }}
        </button>
      </div>
    </div>

    <!-- SVG Comparison Dataflow -->
    <div class="border-b border-n-border bg-n-bg/50 px-4 py-3">
      <svg
        viewBox="0 0 640 164"
        class="h-auto w-full"
        role="img"
        aria-label="Standard LayerNorm vs Adaptive LayerNorm dataflow"
      >
        <defs>
          <marker
            id="ln-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--n-text-muted)" />
          </marker>
        </defs>

        <!-- Row 1: Standard LayerNorm -->
        <g :opacity="isAdaptiveMode ? 0.38 : 1">
          <text
            x="10"
            y="18"
            font-size="10.5"
            font-weight="600"
            fill="var(--n-text-muted)"
            class="n-mono"
          >
            STANDARD / TRUNK
          </text>

          <rect
            x="10"
            y="26"
            width="64"
            height="32"
            rx="6"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <text x="42" y="46" text-anchor="middle" font-size="12" fill="var(--n-text)">x</text>

          <line
            x1="74"
            y1="42"
            x2="108"
            y2="42"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <rect
            x="110"
            y="26"
            width="124"
            height="32"
            rx="6"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <text x="172" y="45" text-anchor="middle" font-size="11" fill="var(--n-text)">
            μ, σ² (FP32) → x̂
          </text>

          <line
            x1="234"
            y1="42"
            x2="268"
            y2="42"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <rect
            x="270"
            y="26"
            width="156"
            height="32"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="!isAdaptiveMode ? '#337ea9' : 'var(--n-border)'"
            :stroke-width="!isAdaptiveMode ? 1.6 : 1"
          />
          <text x="348" y="45" text-anchor="middle" font-size="11" fill="var(--n-text)">
            {{
              selectedId === 'non-affine-layernorm'
                ? 'x̂ (no γ, β)'
                : selectedId === 'bias-free-layernorm'
                  ? 'γ ⊙ x̂ (no β)'
                  : 'γ ⊙ x̂ + β'
            }}
          </text>

          <line
            x1="426"
            y1="42"
            x2="462"
            y2="42"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <rect
            x="464"
            y="26"
            width="164"
            height="32"
            rx="6"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <text x="546" y="45" text-anchor="middle" font-size="11" fill="var(--n-text-muted)">
            Static learned γ, β
          </text>
        </g>

        <!-- Divider -->
        <line x1="10" y1="74" x2="630" y2="74" stroke="var(--n-border)" stroke-dasharray="3 3" />

        <!-- Row 2: Adaptive LayerNorm (AdaLN / AdaLN-Zero) -->
        <g :opacity="isAdaptiveMode ? 1 : 0.42">
          <text
            x="10"
            y="92"
            font-size="10.5"
            font-weight="600"
            fill="var(--n-text-muted)"
            class="n-mono"
          >
            DIFFUSION (AdaLN / AdaLN-ZERO)
          </text>

          <rect
            x="10"
            y="100"
            width="64"
            height="28"
            rx="6"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <text x="42" y="118" text-anchor="middle" font-size="11.5" fill="var(--n-text)">a</text>

          <line
            x1="74"
            y1="114"
            x2="108"
            y2="114"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <rect
            x="110"
            y="100"
            width="112"
            height="28"
            rx="6"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <text x="166" y="118" text-anchor="middle" font-size="11" fill="var(--n-text)">
            LN_no_affine(a)
          </text>

          <line
            x1="222"
            y1="114"
            x2="258"
            y2="114"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <!-- Conditioning s branch -->
          <rect
            x="10"
            y="134"
            width="64"
            height="24"
            rx="5"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <text x="42" y="150" text-anchor="middle" font-size="11" fill="var(--n-text)">
            s (cond)
          </text>

          <line
            x1="74"
            y1="146"
            x2="108"
            y2="146"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <rect
            x="110"
            y="134"
            width="112"
            height="24"
            rx="5"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <text x="166" y="150" text-anchor="middle" font-size="10.5" fill="var(--n-text)">
            LN_scale(s) → γ, β
          </text>

          <line
            x1="222"
            y1="146"
            x2="260"
            y2="124"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <rect
            x="262"
            y="100"
            width="172"
            height="28"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="isAdaptiveMode ? '#9065b0' : 'var(--n-border)'"
            :stroke-width="isAdaptiveMode ? 1.6 : 1"
          />
          <text x="348" y="118" text-anchor="middle" font-size="11" fill="var(--n-text)">
            σ(γ(s)) ⊙ â + β(s)
          </text>

          <line
            x1="434"
            y1="114"
            x2="466"
            y2="114"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#ln-arrow)"
          />

          <rect
            x="468"
            y="100"
            width="160"
            height="28"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="isZeroGateMode ? '#9065b0' : 'var(--n-border)'"
            :stroke-width="isZeroGateMode ? 1.6 : 1"
          />
          <text
            x="548"
            y="118"
            text-anchor="middle"
            font-size="10.5"
            :fill="isZeroGateMode ? 'var(--n-text)' : 'var(--n-text-muted)'"
          >
            {{ isZeroGateMode ? '× σ(W_b s − 2.0) Gate' : 'Block(AdaLN(a, s))' }}
          </text>
        </g>
      </svg>
    </div>

    <!-- Selected variant details -->
    <div class="space-y-3 p-4">
      <div>
        <h4 class="text-[14px] font-semibold text-n-text">{{ activeVariant.name }}</h4>
        <div class="mt-1.5 overflow-x-auto rounded border border-n-border bg-n-bg/70 px-3 py-2">
          <MathFormula :formula="activeVariant.formula" compact />
        </div>
      </div>

      <p class="text-[13.5px] leading-[1.6] text-n-text">{{ activeVariant.difference }}</p>

      <div>
        <p class="text-[11px] font-medium uppercase tracking-wide text-n-faint">
          Where used in architecture
        </p>
        <ul class="mt-1 space-y-1">
          <li
            v-for="place in activeVariant.whereUsed"
            :key="place"
            class="flex items-start gap-2 text-[12.5px] text-n-muted"
          >
            <span class="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-n-muted"></span>
            <span>{{ place }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
