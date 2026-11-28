<script setup lang="ts">
import { computed } from 'vue'
import LayerNormVariantsDiagram from '~/components/notion/visuals/LayerNormVariantsDiagram.vue'
import type { SubcomponentVisualKind } from '~/types/architecture'

const props = defineProps<{
  visual: SubcomponentVisualKind
  activeCodeRefKey?: string
}>()

const activeQkvRole = computed<'q' | 'k' | 'v' | 'all'>(() => {
  const k = props.activeCodeRefKey
  if (k === 'query-weights' || k === 'query') return 'q'
  if (k === 'key-weights' || k === 'key') return 'k'
  if (k === 'value-weights' || k === 'value') return 'v'
  return 'all'
})

const activeTriangleDir = computed<'outgoing' | 'incoming' | 'both'>(() => {
  const k = props.activeCodeRefKey
  if (k === 'tri-mul-outgoing' || k === 'tri-attn-starting') return 'outgoing'
  if (k === 'tri-mul-incoming' || k === 'tri-attn-ending') return 'incoming'
  return 'both'
})
</script>

<template>
  <LayerNormVariantsDiagram
    v-if="visual === 'layernorm-variants'"
    :active-code-ref-key="activeCodeRefKey"
  />

  <!-- QKV Projection Diagram -->
  <div
    v-else-if="visual === 'qkv-projection-diagram'"
    class="mt-6 overflow-hidden rounded-lg border border-n-border bg-[var(--n-callout-neutral)]"
  >
    <div class="border-b border-n-border px-4 py-2.5 text-[12px] font-semibold text-n-muted">
      Multi-Head Q / K / V Projection Flow
    </div>
    <div class="bg-n-bg/50 px-4 py-3">
      <svg
        viewBox="0 0 600 176"
        class="h-auto w-full"
        role="img"
        aria-label="Multi-head Q, K, V projection diagram"
      >
        <defs>
          <marker
            id="qkv-arr"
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

        <!-- Input X -->
        <rect
          x="16"
          y="64"
          width="96"
          height="46"
          rx="6"
          fill="var(--n-callout-neutral)"
          stroke="var(--n-border)"
        />
        <text
          x="64"
          y="84"
          text-anchor="middle"
          font-size="12"
          font-weight="600"
          fill="var(--n-text)"
        >
          Norm(X)
        </text>
        <text
          x="64"
          y="100"
          text-anchor="middle"
          font-size="10"
          fill="var(--n-text-muted)"
          class="n-mono"
        >
          [*, N, C]
        </text>

        <!-- Branch lines -->
        <path
          d="M 112 87 L 154 32"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#qkv-arr)"
        />
        <path
          d="M 112 87 L 154 87"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#qkv-arr)"
        />
        <path
          d="M 112 87 L 154 142"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#qkv-arr)"
        />

        <!-- Q Row -->
        <g :opacity="activeQkvRole === 'all' || activeQkvRole === 'q' ? 1 : 0.35">
          <rect
            x="160"
            y="12"
            width="120"
            height="38"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="activeQkvRole === 'q' ? '#337ea9' : 'var(--n-border)'"
            :stroke-width="activeQkvRole === 'q' ? 1.8 : 1"
          />
          <text x="220" y="35" text-anchor="middle" font-size="11.5" fill="var(--n-text)">
            W_Q (Linear)
          </text>
          <line
            x1="280"
            y1="31"
            x2="334"
            y2="31"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#qkv-arr)"
          />
          <rect
            x="340"
            y="12"
            width="230"
            height="38"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="activeQkvRole === 'q' ? '#337ea9' : 'var(--n-border)'"
            :stroke-width="activeQkvRole === 'q' ? 1.8 : 1"
          />
          <text
            x="455"
            y="29"
            text-anchor="middle"
            font-size="11.5"
            font-weight="600"
            fill="var(--n-text)"
          >
            Query Q ÷ √d_head
          </text>
          <text
            x="455"
            y="43"
            text-anchor="middle"
            font-size="10"
            fill="var(--n-text-muted)"
            class="n-mono"
          >
            [*, H, N, d_head]
          </text>
        </g>

        <!-- K Row -->
        <g :opacity="activeQkvRole === 'all' || activeQkvRole === 'k' ? 1 : 0.35">
          <rect
            x="160"
            y="68"
            width="120"
            height="38"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="activeQkvRole === 'k' ? '#337ea9' : 'var(--n-border)'"
            :stroke-width="activeQkvRole === 'k' ? 1.8 : 1"
          />
          <text x="220" y="91" text-anchor="middle" font-size="11.5" fill="var(--n-text)">
            W_K (NoBias)
          </text>
          <line
            x1="280"
            y1="87"
            x2="334"
            y2="87"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#qkv-arr)"
          />
          <rect
            x="340"
            y="68"
            width="230"
            height="38"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="activeQkvRole === 'k' ? '#337ea9' : 'var(--n-border)'"
            :stroke-width="activeQkvRole === 'k' ? 1.8 : 1"
          />
          <text
            x="455"
            y="85"
            text-anchor="middle"
            font-size="11.5"
            font-weight="600"
            fill="var(--n-text)"
          >
            Key K (transposed for QKᵀ)
          </text>
          <text
            x="455"
            y="99"
            text-anchor="middle"
            font-size="10"
            fill="var(--n-text-muted)"
            class="n-mono"
          >
            [*, H, N, d_head]
          </text>
        </g>

        <!-- V Row -->
        <g :opacity="activeQkvRole === 'all' || activeQkvRole === 'v' ? 1 : 0.35">
          <rect
            x="160"
            y="124"
            width="120"
            height="38"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="activeQkvRole === 'v' ? '#337ea9' : 'var(--n-border)'"
            :stroke-width="activeQkvRole === 'v' ? 1.8 : 1"
          />
          <text x="220" y="147" text-anchor="middle" font-size="11.5" fill="var(--n-text)">
            W_V (NoBias)
          </text>
          <line
            x1="280"
            y1="143"
            x2="334"
            y2="143"
            stroke="var(--n-text-muted)"
            stroke-width="1.3"
            marker-end="url(#qkv-arr)"
          />
          <rect
            x="340"
            y="124"
            width="230"
            height="38"
            rx="6"
            fill="var(--n-callout-neutral)"
            :stroke="activeQkvRole === 'v' ? '#337ea9' : 'var(--n-border)'"
            :stroke-width="activeQkvRole === 'v' ? 1.8 : 1"
          />
          <text
            x="455"
            y="141"
            text-anchor="middle"
            font-size="11.5"
            font-weight="600"
            fill="var(--n-text)"
          >
            Value V
          </text>
          <text
            x="455"
            y="155"
            text-anchor="middle"
            font-size="10"
            fill="var(--n-text-muted)"
            class="n-mono"
          >
            [*, H, N, d_head]
          </text>
        </g>
      </svg>
    </div>
  </div>

  <!-- Triangle Update Diagram -->
  <div
    v-else-if="visual === 'triangle-update-diagram'"
    class="mt-6 overflow-hidden rounded-lg border border-n-border bg-[var(--n-callout-neutral)]"
  >
    <div class="border-b border-n-border px-4 py-2.5 text-[12px] font-semibold text-n-muted">
      Triangle Edge Geometry: Outgoing vs Incoming
    </div>
    <div class="bg-n-bg/50 px-4 py-3">
      <svg
        viewBox="0 0 600 156"
        class="h-auto w-full"
        role="img"
        aria-label="Outgoing vs Incoming triangle edge diagram"
      >
        <defs>
          <marker
            id="tri-arr"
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

        <!-- Outgoing Triangle -->
        <g :opacity="activeTriangleDir === 'both' || activeTriangleDir === 'outgoing' ? 1 : 0.35">
          <rect
            x="12"
            y="8"
            width="274"
            height="140"
            rx="8"
            fill="var(--n-callout-neutral)"
            :stroke="activeTriangleDir === 'outgoing' ? '#9065b0' : 'var(--n-border)'"
            :stroke-width="activeTriangleDir === 'outgoing' ? 1.7 : 1"
          />
          <text
            x="149"
            y="27"
            text-anchor="middle"
            font-size="11.5"
            font-weight="600"
            fill="var(--n-text)"
          >
            Outgoing / Starting: (i,k) + (j,k) → (i,j)
          </text>
          <!-- Nodes i, j, k -->
          <circle cx="72" cy="118" r="14" fill="var(--n-bg)" stroke="var(--n-border)" />
          <text x="72" y="122" text-anchor="middle" font-size="11.5" fill="var(--n-text)">i</text>
          <circle cx="226" cy="118" r="14" fill="var(--n-bg)" stroke="var(--n-border)" />
          <text x="226" y="122" text-anchor="middle" font-size="11.5" fill="var(--n-text)">j</text>
          <circle cx="149" cy="54" r="14" fill="var(--n-bg)" stroke="var(--n-border)" />
          <text x="149" y="58" text-anchor="middle" font-size="11.5" fill="var(--n-text)">k</text>
          <!-- Edges -->
          <line
            x1="84"
            y1="108"
            x2="136"
            y2="64"
            stroke="#9065b0"
            stroke-width="1.6"
            marker-end="url(#tri-arr)"
          />
          <line
            x1="214"
            y1="108"
            x2="162"
            y2="64"
            stroke="#9065b0"
            stroke-width="1.6"
            marker-end="url(#tri-arr)"
          />
          <line
            x1="88"
            y1="118"
            x2="208"
            y2="118"
            stroke="var(--n-text-muted)"
            stroke-width="1.4"
            stroke-dasharray="4 3"
            marker-end="url(#tri-arr)"
          />
        </g>

        <!-- Incoming Triangle -->
        <g :opacity="activeTriangleDir === 'both' || activeTriangleDir === 'incoming' ? 1 : 0.35">
          <rect
            x="314"
            y="8"
            width="274"
            height="140"
            rx="8"
            fill="var(--n-callout-neutral)"
            :stroke="activeTriangleDir === 'incoming' ? '#9065b0' : 'var(--n-border)'"
            :stroke-width="activeTriangleDir === 'incoming' ? 1.7 : 1"
          />
          <text
            x="451"
            y="27"
            text-anchor="middle"
            font-size="11.5"
            font-weight="600"
            fill="var(--n-text)"
          >
            Incoming / Ending: (k,i) + (k,j) → (i,j)
          </text>
          <circle cx="374" cy="118" r="14" fill="var(--n-bg)" stroke="var(--n-border)" />
          <text x="374" y="122" text-anchor="middle" font-size="11.5" fill="var(--n-text)">i</text>
          <circle cx="528" cy="118" r="14" fill="var(--n-bg)" stroke="var(--n-border)" />
          <text x="528" y="122" text-anchor="middle" font-size="11.5" fill="var(--n-text)">j</text>
          <circle cx="451" cy="54" r="14" fill="var(--n-bg)" stroke="var(--n-border)" />
          <text x="451" y="58" text-anchor="middle" font-size="11.5" fill="var(--n-text)">k</text>
          <!-- Edges -->
          <line
            x1="439"
            y1="64"
            x2="387"
            y2="108"
            stroke="#9065b0"
            stroke-width="1.6"
            marker-end="url(#tri-arr)"
          />
          <line
            x1="463"
            y1="64"
            x2="515"
            y2="108"
            stroke="#9065b0"
            stroke-width="1.6"
            marker-end="url(#tri-arr)"
          />
          <line
            x1="390"
            y1="118"
            x2="510"
            y2="118"
            stroke="var(--n-text-muted)"
            stroke-width="1.4"
            stroke-dasharray="4 3"
            marker-end="url(#tri-arr)"
          />
        </g>
      </svg>
    </div>
  </div>

  <!-- SwiGLU Gate Diagram -->
  <div
    v-else-if="visual === 'swiglu-gate-diagram'"
    class="mt-6 overflow-hidden rounded-lg border border-n-border bg-[var(--n-callout-neutral)]"
  >
    <div class="border-b border-n-border px-4 py-2.5 text-[12px] font-semibold text-n-muted">
      SwiGLU Parallel Gated Feed-Forward
    </div>
    <div class="bg-n-bg/50 px-4 py-3">
      <svg
        viewBox="0 0 600 128"
        class="h-auto w-full"
        role="img"
        aria-label="SwiGLU gated linear unit diagram"
      >
        <defs>
          <marker
            id="swi-arr"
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

        <rect
          x="14"
          y="42"
          width="82"
          height="42"
          rx="6"
          fill="var(--n-callout-neutral)"
          stroke="var(--n-border)"
        />
        <text
          x="55"
          y="67"
          text-anchor="middle"
          font-size="11.5"
          font-weight="600"
          fill="var(--n-text)"
        >
          LN(x)
        </text>

        <path
          d="M 96 63 L 146 32"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#swi-arr)"
        />
        <path
          d="M 96 63 L 146 94"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#swi-arr)"
        />

        <!-- Gate branch -->
        <rect
          x="152"
          y="12"
          width="172"
          height="38"
          rx="6"
          fill="var(--n-callout-neutral)"
          stroke="#cb912f"
          stroke-width="1.4"
        />
        <text x="238" y="35" text-anchor="middle" font-size="11.5" fill="var(--n-text)">
          Gate: SiLU(x W_a)
        </text>

        <!-- Up branch -->
        <rect
          x="152"
          y="76"
          width="172"
          height="38"
          rx="6"
          fill="var(--n-callout-neutral)"
          stroke="var(--n-border)"
        />
        <text x="238" y="99" text-anchor="middle" font-size="11.5" fill="var(--n-text)">
          Up: x W_b (4×)
        </text>

        <path
          d="M 324 31 L 368 55"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#swi-arr)"
        />
        <path
          d="M 324 95 L 368 71"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#swi-arr)"
        />

        <!-- Multiply -->
        <circle cx="388" cy="63" r="16" fill="var(--n-callout-neutral)" stroke="var(--n-border)" />
        <text
          x="388"
          y="67"
          text-anchor="middle"
          font-size="14"
          font-weight="600"
          fill="var(--n-text)"
        >
          ⊙
        </text>

        <line
          x1="404"
          y1="63"
          x2="444"
          y2="63"
          stroke="var(--n-text-muted)"
          stroke-width="1.3"
          marker-end="url(#swi-arr)"
        />

        <!-- Down proj -->
        <rect
          x="450"
          y="42"
          width="134"
          height="42"
          rx="6"
          fill="var(--n-callout-neutral)"
          stroke="var(--n-border)"
        />
        <text
          x="517"
          y="61"
          text-anchor="middle"
          font-size="11.5"
          font-weight="600"
          fill="var(--n-text)"
        >
          Down W_out
        </text>
        <text
          x="517"
          y="75"
          text-anchor="middle"
          font-size="10"
          fill="var(--n-text-muted)"
          class="n-mono"
        >
          4× → C
        </text>
      </svg>
    </div>
  </div>

  <!-- EDM Schedule Curve -->
  <div
    v-else-if="visual === 'edm-schedule-curve'"
    class="mt-6 overflow-hidden rounded-lg border border-n-border bg-[var(--n-callout-neutral)]"
  >
    <div class="border-b border-n-border px-4 py-2.5 text-[12px] font-semibold text-n-muted">
      EDM Noise Schedule σ(t) &amp; Euler Denoising Step
    </div>
    <div class="bg-n-bg/50 px-4 py-3">
      <svg
        viewBox="0 0 600 148"
        class="h-auto w-full"
        role="img"
        aria-label="EDM noise schedule curve and Euler denoising step"
      >
        <!-- Axes -->
        <line x1="48" y1="16" x2="48" y2="118" stroke="var(--n-border)" stroke-width="1.2" />
        <line x1="48" y1="118" x2="352" y2="118" stroke="var(--n-border)" stroke-width="1.2" />
        <text x="16" y="24" font-size="10" fill="var(--n-text-muted)" class="n-mono">σ(t)</text>
        <text
          x="348"
          y="134"
          text-anchor="end"
          font-size="10"
          fill="var(--n-text-muted)"
          class="n-mono"
        >
          200 Rollout Steps (τ)
        </text>
        <text x="54" y="26" font-size="9.5" fill="var(--n-text-muted)" class="n-mono">160 Å</text>
        <text x="306" y="110" font-size="9.5" fill="var(--n-text-muted)" class="n-mono">
          0.0004 Å
        </text>

        <!-- Exponential decay curve -->
        <path d="M 52 24 Q 110 88, 344 114" fill="none" stroke="#ec4899" stroke-width="2.2" />
        <circle cx="112" cy="64" r="3.5" fill="#ec4899" />
        <text x="120" y="60" font-size="9.5" fill="var(--n-text-muted)">Churn γ &gt; 0</text>

        <!-- Euler step box -->
        <rect
          x="376"
          y="22"
          width="210"
          height="94"
          rx="8"
          fill="var(--n-callout-neutral)"
          stroke="var(--n-border)"
        />
        <text
          x="481"
          y="44"
          text-anchor="middle"
          font-size="11.5"
          font-weight="600"
          fill="var(--n-text)"
        >
          Euler Update Step
        </text>
        <text
          x="481"
          y="68"
          text-anchor="middle"
          font-size="10.5"
          fill="var(--n-text)"
          class="n-mono"
        >
          δ = (x_noisy − x_den) / t
        </text>
        <text
          x="481"
          y="88"
          text-anchor="middle"
          font-size="10.5"
          fill="var(--n-text)"
          class="n-mono"
        >
          x_next = x_noisy + 1.5·dt·δ
        </text>
        <text x="481" y="106" text-anchor="middle" font-size="9.5" fill="var(--n-text-muted)">
          step_scale = 1.5
        </text>
      </svg>
    </div>
  </div>

  <!-- Distogram 64-bin Pairwise Distance Distribution Diagram -->
  <div
    v-else-if="visual === 'distogram-diagram'"
    class="mt-6 overflow-hidden rounded-lg border border-n-border bg-[var(--n-callout-neutral)]"
  >
    <div class="border-b border-n-border px-4 py-2.5 text-[12px] font-semibold text-n-muted">
      Pair Matrix Cell (i, j) → 64-Bin Distance Distribution (2–22 Å)
    </div>
    <div class="bg-n-bg/50 px-4 py-3">
      <svg
        viewBox="0 0 600 176"
        class="h-auto w-full"
        role="img"
        aria-label="Distogram 2D pair cell expanding into a 64-bin distance histogram from 2 to 22 Angstroms"
      >
        <defs>
          <marker
            id="disto-arr"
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

        <!-- Left: 2D Symmetric Pair Grid [N, N] -->
        <text
          x="84"
          y="20"
          text-anchor="middle"
          font-size="11"
          font-weight="600"
          fill="var(--n-text)"
        >
          Trunk Pair z_ij + z_ji
        </text>
        <g transform="translate(34, 30)">
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            rx="6"
            fill="var(--n-callout-neutral)"
            stroke="var(--n-border)"
          />
          <!-- Grid lines (5x5) -->
          <line x1="20" y1="0" x2="20" y2="100" stroke="var(--n-border)" stroke-width="0.8" />
          <line x1="40" y1="0" x2="40" y2="100" stroke="var(--n-border)" stroke-width="0.8" />
          <line x1="60" y1="0" x2="60" y2="100" stroke="var(--n-border)" stroke-width="0.8" />
          <line x1="80" y1="0" x2="80" y2="100" stroke="var(--n-border)" stroke-width="0.8" />
          <line x1="0" y1="20" x2="100" y2="20" stroke="var(--n-border)" stroke-width="0.8" />
          <line x1="0" y1="40" x2="100" y2="40" stroke="var(--n-border)" stroke-width="0.8" />
          <line x1="0" y1="60" x2="100" y2="60" stroke="var(--n-border)" stroke-width="0.8" />
          <line x1="0" y1="80" x2="100" y2="80" stroke="var(--n-border)" stroke-width="0.8" />

          <!-- Diagonal cells -->
          <rect x="2" y="2" width="16" height="16" rx="2" fill="#337ea9" opacity="0.18" />
          <rect x="22" y="22" width="16" height="16" rx="2" fill="#337ea9" opacity="0.18" />
          <rect x="42" y="42" width="16" height="16" rx="2" fill="#337ea9" opacity="0.18" />
          <rect x="62" y="62" width="16" height="16" rx="2" fill="#337ea9" opacity="0.18" />
          <rect x="82" y="82" width="16" height="16" rx="2" fill="#337ea9" opacity="0.18" />

          <!-- Highlighted pair (i, j) and symmetric (j, i) -->
          <rect
            x="60"
            y="20"
            width="20"
            height="20"
            rx="3"
            fill="#337ea9"
            fill-opacity="0.25"
            stroke="#337ea9"
            stroke-width="1.8"
          />
          <text
            x="70"
            y="33"
            text-anchor="middle"
            font-size="9"
            font-weight="700"
            fill="var(--n-text)"
            class="n-mono"
          >
            i,j
          </text>
          <rect
            x="20"
            y="60"
            width="20"
            height="20"
            rx="3"
            fill="#337ea9"
            fill-opacity="0.12"
            stroke="#337ea9"
            stroke-dasharray="2 2"
            stroke-width="1.2"
          />
        </g>
        <text
          x="84"
          y="148"
          text-anchor="middle"
          font-size="10"
          fill="var(--n-text-muted)"
          class="n-mono"
        >
          [N, N, C_z]
        </text>

        <!-- Projection arrow -->
        <path
          d="M 142 80 L 210 80"
          fill="none"
          stroke="var(--n-text-muted)"
          stroke-width="1.5"
          marker-end="url(#disto-arr)"
        />
        <text
          x="176"
          y="70"
          text-anchor="middle"
          font-size="9.5"
          fill="var(--n-text-muted)"
          class="n-mono"
        >
          Linear
        </text>
        <text
          x="176"
          y="95"
          text-anchor="middle"
          font-size="9.5"
          fill="var(--n-text-muted)"
          class="n-mono"
        >
          + Softmax
        </text>

        <!-- Right: 64-bin probability distribution -->
        <rect
          x="220"
          y="20"
          width="364"
          height="136"
          rx="8"
          fill="var(--n-callout-neutral)"
          stroke="var(--n-border)"
        />
        <text
          x="402"
          y="39"
          text-anchor="middle"
          font-size="11"
          font-weight="600"
          fill="var(--n-text)"
        >
          P(d_ij ∈ bin_b) across 64 distance bins
        </text>

        <!-- Axes -->
        <line x1="244" y1="126" x2="560" y2="126" stroke="var(--n-border)" stroke-width="1.2" />
        <line x1="244" y1="52" x2="244" y2="126" stroke="var(--n-border)" stroke-width="1.2" />

        <!-- Histogram bars (16 representative bars across 2..22+ Å) -->
        <rect x="252" y="120" width="14" height="6" rx="1.5" fill="#337ea9" opacity="0.45" />
        <rect x="270" y="114" width="14" height="12" rx="1.5" fill="#337ea9" opacity="0.55" />
        <rect x="288" y="96" width="14" height="30" rx="1.5" fill="#337ea9" opacity="0.7" />
        <rect x="306" y="64" width="14" height="62" rx="1.5" fill="#337ea9" opacity="0.95" />
        <rect x="324" y="56" width="14" height="70" rx="1.5" fill="#337ea9" />
        <rect x="342" y="72" width="14" height="54" rx="1.5" fill="#337ea9" opacity="0.85" />
        <rect x="360" y="98" width="14" height="28" rx="1.5" fill="#337ea9" opacity="0.65" />
        <rect x="378" y="112" width="14" height="14" rx="1.5" fill="#337ea9" opacity="0.5" />
        <rect x="396" y="118" width="14" height="8" rx="1.5" fill="#337ea9" opacity="0.4" />
        <rect x="414" y="121" width="14" height="5" rx="1.5" fill="#337ea9" opacity="0.35" />
        <rect x="432" y="122" width="14" height="4" rx="1.5" fill="#337ea9" opacity="0.3" />
        <rect x="450" y="123" width="14" height="3" rx="1.5" fill="#337ea9" opacity="0.25" />
        <rect x="468" y="123" width="14" height="3" rx="1.5" fill="#337ea9" opacity="0.25" />
        <rect x="486" y="123" width="14" height="3" rx="1.5" fill="#337ea9" opacity="0.25" />
        <rect x="504" y="122" width="14" height="4" rx="1.5" fill="#337ea9" opacity="0.3" />
        <rect x="526" y="116" width="22" height="10" rx="1.5" fill="#cb912f" opacity="0.65" />

        <!-- Labels -->
        <text x="252" y="142" font-size="9.5" fill="var(--n-text-muted)" class="n-mono">2 Å</text>
        <text
          x="331"
          y="142"
          text-anchor="middle"
          font-size="9.5"
          font-weight="600"
          fill="#337ea9"
          class="n-mono"
        >
          ~8.4 Å
        </text>
        <text
          x="518"
          y="142"
          text-anchor="end"
          font-size="9.5"
          fill="var(--n-text-muted)"
          class="n-mono"
        >
          22 Å
        </text>
        <text x="548" y="142" text-anchor="end" font-size="9" fill="#cb912f" class="n-mono">
          &gt;22
        </text>
      </svg>
    </div>
  </div>
</template>
