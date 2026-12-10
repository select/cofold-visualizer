<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { navigateTo } from '#app'
import CompareViewportCard from '~/components/CompareViewportCard.vue'
import { MODELS, getModelSlug } from '~/models/registry'
import { useVisualizerStore } from '~/stores/useVisualizerStore'

const store = useVisualizerStore()
const availableModelCount = computed(() => MODELS.filter(m => m.status === 'available').length)

const hoveredModelId = ref<string | null>(null)
const resetNonces = reactive<Record<string, number>>({})

function resetModelCamera(modelId: string) {
  resetNonces[modelId] = (resetNonces[modelId] ?? 0) + 1
}

function resetAllCameras() {
  for (const model of store.compareModels) {
    resetModelCamera(model.id)
  }
}

function openModel(modelId: string) {
  store.setModel(modelId)
  store.setViewMode('split')
  void navigateTo(`/${getModelSlug(modelId)}`)
}
</script>

<template>
  <div class="flex min-h-0 flex-1 overflow-hidden bg-n-canvas">
    <!-- Full-height vertical stack of 3D model visualizations -->
    <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <TransitionGroup name="compare-list" tag="div" class="flex min-h-0 flex-1 flex-col">
        <CompareViewportCard
          v-for="(model, idx) in store.compareModels"
          :key="model.id"
          :model="model"
          :index="idx"
          :highlighted="hoveredModelId === model.id"
          :reset-nonce="resetNonces[model.id] ?? 0"
          @hover="hoveredModelId = $event"
        />
      </TransitionGroup>
    </div>

    <!-- Right dock: ordering, details, and camera reset -->
    <aside
      class="flex w-[260px] shrink-0 flex-col overflow-hidden border-l border-n-border bg-n-bg"
      aria-label="Compare models dock"
    >
      <!-- Dock header -->
      <div class="flex flex-col gap-2 border-b border-n-border px-3 py-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-1.5">
            <span class="i-lucide-rows-3 h-4 w-4 shrink-0 text-n-muted"></span>
            <h2 class="truncate text-[13px] font-semibold text-n-text">
              Compare ({{ store.compareModels.length }})
            </h2>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            <button
              v-if="store.compareModels.length < availableModelCount"
              type="button"
              class="n-btn n-btn-sm h-6 px-2 text-[11px]"
              title="Show all available models"
              @click="store.selectAllCompareModels()"
            >
              All ({{ availableModelCount }})
            </button>
            <button
              type="button"
              class="n-btn n-btn-icon h-6 w-6"
              title="Reset all cameras"
              aria-label="Reset all cameras"
              @click="resetAllCameras()"
            >
              <span class="i-lucide-rotate-ccw h-3.5 w-3.5"></span>
            </button>
            <button
              type="button"
              class="n-btn n-btn-icon h-6 w-6"
              title="Reset model order"
              aria-label="Reset model order"
              @click="store.resetCompareOrder()"
            >
              <span class="i-lucide-list-restart h-3.5 w-3.5"></span>
            </button>
          </div>
        </div>

        <p class="text-[11px] leading-snug text-n-muted">
          Move models with ↑ / ↓ to compare similar architectures next to each other.
        </p>
      </div>

      <!-- Reorderable model cards -->
      <div class="min-h-0 flex-1 overflow-y-auto p-2">
        <TransitionGroup name="compare-list" tag="div" class="flex flex-col gap-1.5">
          <div
            v-for="(model, idx) in store.compareModels"
            :key="model.id"
            class="min-w-0 rounded-lg border border-n-border bg-n-bg p-2 transition-colors"
            :class="hoveredModelId === model.id ? 'border-n-accent/50 bg-n-hover/50' : ''"
            @pointerenter="hoveredModelId = model.id"
            @pointerleave="hoveredModelId = null"
          >
            <div class="flex items-start justify-between gap-1">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span
                    class="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded bg-n-hover px-1 font-mono text-[10px] font-semibold text-n-muted"
                  >
                    #{{ idx + 1 }}
                  </span>
                  <span class="truncate text-[12.5px] font-semibold text-n-text">
                    {{ model.name }}
                  </span>
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-1">
                  <span
                    class="rounded border border-n-border bg-n-hover/60 px-1.5 py-0.25 font-mono text-[10px] text-n-muted"
                  >
                    {{ model.version }}
                  </span>
                  <span
                    v-for="tag in model.tags.slice(0, 2)"
                    :key="tag"
                    class="rounded-full bg-n-hover px-1.5 py-0.25 text-[10px] text-n-muted"
                  >
                    {{ tag }}
                  </span>
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  class="n-btn n-btn-icon h-6 w-6 disabled:cursor-not-allowed disabled:opacity-30"
                  :disabled="store.compareModels.length <= 2"
                  :aria-label="`Remove ${model.name} from compare`"
                  :title="
                    store.compareModels.length <= 2
                      ? 'At least 2 models required'
                      : 'Remove from compare'
                  "
                  @click="store.toggleCompareModel(model.id)"
                >
                  <span class="i-lucide-x h-3.5 w-3.5"></span>
                </button>
                <button
                  type="button"
                  class="n-btn n-btn-icon h-6 w-6 disabled:cursor-not-allowed disabled:opacity-30"
                  :disabled="idx === 0"
                  :aria-label="`Move ${model.name} up`"
                  title="Move up"
                  @click="store.moveCompareModel(model.id, 'up')"
                >
                  <span class="i-lucide-arrow-up h-3.5 w-3.5"></span>
                </button>
                <button
                  type="button"
                  class="n-btn n-btn-icon h-6 w-6 disabled:cursor-not-allowed disabled:opacity-30"
                  :disabled="idx === store.compareModels.length - 1"
                  :aria-label="`Move ${model.name} down`"
                  title="Move down"
                  @click="store.moveCompareModel(model.id, 'down')"
                >
                  <span class="i-lucide-arrow-down h-3.5 w-3.5"></span>
                </button>
              </div>
            </div>

            <div class="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[10.5px] text-n-muted">
              <span v-for="stat in model.stats.slice(0, 2)" :key="stat.label" class="truncate">
                <span class="text-n-faint">{{ stat.label }}:</span>
                <span class="ml-1 font-mono text-n-text">{{ stat.value }}</span>
              </span>
            </div>

            <div
              class="mt-1.5 flex items-center justify-end gap-1 border-t border-n-border/60 pt-1.5"
            >
              <button
                type="button"
                class="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-n-muted transition-colors hover:bg-n-hover hover:text-n-text"
                :aria-label="`Reset ${model.name} camera`"
                @click="resetModelCamera(model.id)"
              >
                <span class="i-lucide-rotate-ccw h-3 w-3"></span>
                <span>Reset</span>
              </button>
              <button
                type="button"
                class="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-n-text transition-colors hover:bg-n-hover"
                :aria-label="`Inspect ${model.name} in Split View`"
                @click="openModel(model.id)"
              >
                <span class="i-lucide-maximize-2 h-3 w-3 text-n-muted"></span>
                <span>Inspect</span>
              </button>
            </div>
          </div>
        </TransitionGroup>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.compare-list-move {
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
</style>
