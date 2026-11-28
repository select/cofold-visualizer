<script setup lang="ts">
import GlossaryText from '~/components/notion/GlossaryText.vue'
import NotionToggle from '~/components/notion/NotionToggle.vue'
import { PLDDT_COLORS } from '~/engine/cifRibbon'

const plddtBands = [
  {
    range: '> 90',
    label: 'Very high',
    color: PLDDT_COLORS.veryHigh,
    meaning: 'Backbone and side chains are typically predicted with high accuracy.',
  },
  {
    range: '70–90',
    label: 'Confident',
    color: PLDDT_COLORS.confident,
    meaning: 'Generally accurate backbone; some side chains may be misplaced.',
  },
  {
    range: '50–70',
    label: 'Low',
    color: PLDDT_COLORS.low,
    meaning: 'Treat local geometry and side-chain orientations with caution.',
  },
  {
    range: '< 50',
    label: 'Very low',
    color: PLDDT_COLORS.veryLow,
    meaning:
      'Likely flexible or intrinsically disordered (e.g. linkers), or lacks structural information; do not interpret as a fixed fold.',
  },
] as const

const caveats = [
  {
    title: 'Why regions score low (< 50)',
    body: 'Low pLDDT has two distinct causes: either the region is naturally flexible or intrinsically disordered (common in variable linkers between conserved globular domains), or it has a defined fold that the model lacks enough evolutionary or structural information to predict.',
  },
  {
    title: 'Caveat: conditionally folded IDRs',
    body: 'Some intrinsically disordered regions are unstructured when unbound but fold upon binding a partner (e.g. 4E-BP2) or after post-translational modification. Models often predict that conditionally folded state with high pLDDT even without the partner present.',
  },
  {
    title: 'Global & interface metrics (PAE, PDE, pTM / ipTM)',
    body: 'PAE estimates the positional error (0–32 Å) of residue j when aligned on residue i, indicating whether domain packing and multi-chain interfaces are well-determined. PDE estimates pairwise distance error, and sample ranking weights interface accuracy via 0.2·pTM + 0.8·ipTM.',
  },
] as const
</script>

<template>
  <section class="mt-7 space-y-5">
    <!-- pLDDT score bands card -->
    <div class="overflow-hidden rounded-lg border border-n-border bg-[var(--n-callout-neutral)]">
      <div class="border-b border-n-border px-4 py-2.5">
        <div class="flex items-center gap-2">
          <span class="i-lucide-activity h-4 w-4 text-[#ea580c]"></span>
          <h3 class="text-[13.5px] font-semibold text-n-text">pLDDT — Local Confidence (0–100)</h3>
        </div>
        <p class="mt-1 text-[12.5px] leading-[1.5] text-n-muted">
          <GlossaryText
            text="Superposition-free per-residue / per-atom estimate of local distance accuracy (based on lDDT-Cα). Scores vary along a chain to flag reliable vs. uncertain regions."
          />
        </p>
      </div>

      <ul class="divide-y divide-n-border/70 bg-n-bg">
        <li
          v-for="band in plddtBands"
          :key="band.range"
          class="flex items-start gap-3 px-4 py-2.5 text-[13px]"
        >
          <span
            class="mt-[4px] h-2.5 w-2.5 shrink-0 rounded-sm"
            :style="{ backgroundColor: band.color }"
          ></span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-baseline gap-x-2">
              <code class="n-mono text-[12px] font-semibold text-n-text">{{ band.range }}</code>
              <span class="font-medium text-n-text">{{ band.label }}</span>
            </div>
            <p class="mt-0.5 text-[12.5px] leading-[1.5] text-n-muted">
              {{ band.meaning }}
            </p>
          </div>
        </li>
      </ul>
    </div>

    <!-- Local vs. global callout -->
    <div class="n-callout" data-tone="amber">
      <span
        class="i-lucide-triangle-alert mt-[2px] h-5 w-5 shrink-0 text-[#cb912f] dark:text-[#d9a74a]"
      ></span>
      <p class="text-[14.5px] leading-[1.6] text-n-text">
        <strong>pLDDT is strictly local.</strong> High pLDDT across every domain does not guarantee
        their relative positions or orientations are correct — inspect <strong>PAE</strong> and
        <strong>pTM / ipTM</strong> for inter-domain packing and complex interfaces.
      </p>
    </div>

    <!-- Collapsible interpretation notes -->
    <div>
      <NotionToggle v-for="item in caveats" :key="item.title" :title="item.title">
        <GlossaryText :text="item.body" />
      </NotionToggle>
    </div>
  </section>
</template>
