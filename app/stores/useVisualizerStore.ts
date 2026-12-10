import { defineStore } from 'pinia'
import { CIF_PRESETS, getCifPresetById } from '~/models/cifExamples'
import { getInputSourceById } from '~/models/inputExamples'
import { getOutputSpecById } from '~/models/outputSpecs'
import { DEFAULT_MODEL, MODELS, getModelById } from '~/models/registry'
import type {
  FoldingModelSpec,
  InputSourceId,
  InputSourceSpec,
  OutputId,
  OutputSpec,
  SubcomponentMeta,
  TensorBlock3D,
  WalkthroughStep,
} from '~/types/architecture'

export type VisualizerTheme = 'light' | 'dark'
export type VisualizerViewMode = 'split' | 'canvas' | 'docs' | 'compare'
export type DetailLevel = 'simplified' | 'mixed' | 'detailed'

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

export const useVisualizerStore = defineStore('visualizer', {
  state: () => ({
    activeModelId: DEFAULT_MODEL.id,
    activeStepIndex: 0,
    selectedBlockId: null as string | null,
    hoveredBlockId: null as string | null,
    selectedSubcomponent: null as SubcomponentMeta | null,
    hoveredSubcomponent: null as SubcomponentMeta | null,
    selectedInputSourceId: null as InputSourceId | null,
    hoveredInputSourceId: null as InputSourceId | null,
    selectedOutputId: null as OutputId | null,
    hoveredOutputId: null as OutputId | null,
    activeGlossaryTermId: null as string | null,
    hoverPointer: null as { x: number; y: number } | null,
    theme: 'light' as VisualizerTheme,
    isFlowPlaying: true,
    overviewPauseProgress: 0,
    recycleCycle: 4,
    cameraResetNonce: 0,
    viewMode: 'split' as VisualizerViewMode,
    compareOrder: MODELS.filter(m => m.status === 'available').map(m => m.id) as string[],
    compareSelectedIds: MODELS.filter(m => m.status === 'available').map(m => m.id) as string[],
    expandedBlockIds: [] as string[],
    expandedStackBlockIds: [] as string[],
    selectedCifId: CIF_PRESETS[0]!.id as string,
    customCifName: '' as string,
    cifText: CIF_PRESETS[0]!.cifText as string,
    selectedTemplateCifId: CIF_PRESETS[1]!.id as string,
    customTemplateCifName: null as string | null,
    templateCifText: CIF_PRESETS[1]!.cifText as string,
    sidebarOpen: true,
    commandPaletteOpen: false,
  }),

  getters: {
    activeModel(state): FoldingModelSpec {
      const found = getModelById(state.activeModelId)
      if (found && found.status === 'available') {
        return found
      }
      return DEFAULT_MODEL
    },

    compareModels(state): FoldingModelSpec[] {
      const available = MODELS.filter(m => m.status === 'available')
      const byId = new Map(available.map(m => [m.id, m]))
      const ordered: FoldingModelSpec[] = []
      for (const id of state.compareOrder) {
        const m = byId.get(id)
        if (m) {
          ordered.push(m)
          byId.delete(id)
        }
      }
      for (const m of byId.values()) ordered.push(m)
      const selected = new Set(state.compareSelectedIds)
      const filtered = ordered.filter(m => selected.has(m.id))
      return filtered.length >= 2 ? filtered : ordered
    },

    activeStep(): WalkthroughStep | null {
      const steps = this.activeModel.steps
      if (steps.length === 0) return null
      const idx = clampInt(this.activeStepIndex, 0, steps.length - 1)
      return steps[idx] ?? null
    },

    selectedBlock(state): TensorBlock3D | null {
      if (!state.selectedBlockId) return null
      return this.activeModel.blocks.find(b => b.id === state.selectedBlockId) ?? null
    },

    hoveredBlock(state): TensorBlock3D | null {
      if (!state.hoveredBlockId) return null
      return this.activeModel.blocks.find(b => b.id === state.hoveredBlockId) ?? null
    },

    selectedInputSource(state): InputSourceSpec | null {
      if (!state.selectedInputSourceId) return null
      return getInputSourceById(state.selectedInputSourceId)
    },

    hoveredInputSource(state): InputSourceSpec | null {
      if (!state.hoveredInputSourceId) return null
      return getInputSourceById(state.hoveredInputSourceId)
    },

    selectedOutput(state): OutputSpec | null {
      if (!state.selectedOutputId) return null
      return getOutputSpecById(state.selectedOutputId)
    },

    hoveredOutput(state): OutputSpec | null {
      if (!state.hoveredOutputId) return null
      return getOutputSpecById(state.hoveredOutputId)
    },

    totalSteps(): number {
      return this.activeModel.steps.length
    },

    progressPercent(): number {
      const total = this.totalSteps
      if (total <= 1) return total === 1 ? 100 : 0
      const idx = clampInt(this.activeStepIndex, 0, total - 1)
      return Math.round((idx / (total - 1)) * 100)
    },

    expandableBlockIds(): string[] {
      return this.activeModel.blocks.filter(b => Boolean(b.detailedSpec)).map(b => b.id)
    },

    isBlockExpanded(): (id: string) => boolean {
      return (id: string) => this.expandedBlockIds.includes(id)
    },

    stackableBlockIds(): string[] {
      return this.activeModel.blocks
        .filter(b => Boolean(b.detailedSpec) && (b.stackCount ?? 1) > 1)
        .map(b => b.id)
    },

    isBlockStackMulti(): (id: string) => boolean {
      return (id: string) => this.expandedStackBlockIds.includes(id)
    },

    allStacksExpanded(): boolean {
      const ids = this.stackableBlockIds
      return ids.length > 0 && ids.every(id => this.expandedStackBlockIds.includes(id))
    },

    expandedCount(state): number {
      return state.expandedBlockIds.length
    },

    detailLevel(state): DetailLevel {
      if (state.expandedBlockIds.length === 0) return 'simplified'
      const expandable = this.expandableBlockIds
      if (expandable.length > 0 && expandable.every(id => state.expandedBlockIds.includes(id))) {
        return 'detailed'
      }
      return 'mixed'
    },
  },

  actions: {
    setModel(id: string) {
      const target = getModelById(id)
      if (!target || target.status !== 'available') return
      this.activeModelId = target.id
      this.activeStepIndex = 0
      this.selectedBlockId = null
      this.hoveredBlockId = null
      this.selectedSubcomponent = null
      this.hoveredSubcomponent = null
      this.selectedInputSourceId = null
      this.hoveredInputSourceId = null
      this.selectedOutputId = null
      this.hoveredOutputId = null
      this.expandedStackBlockIds = []
      this.activeGlossaryTermId = null
      this.hoverPointer = null
      this.expandedBlockIds = []
      this.recycleCycle = target.recycleConfig?.defaultCycle ?? 4
      this.cameraResetNonce += 1
    },

    goToStep(index: number) {
      const total = this.totalSteps
      if (total === 0) return
      this.activeStepIndex = clampInt(index, 0, total - 1)
      this.selectedBlockId = null
      this.selectedSubcomponent = null
      this.selectedInputSourceId = null
      this.selectedOutputId = null
      this.activeGlossaryTermId = null
    },

    goToStepById(stepId: string) {
      const idx = this.activeModel.steps.findIndex(s => s.id === stepId)
      if (idx >= 0) {
        this.goToStep(idx)
      }
    },

    nextStep() {
      if (this.activeStepIndex < this.totalSteps - 1) {
        this.goToStep(this.activeStepIndex + 1)
      }
    },

    prevStep() {
      if (this.activeStepIndex > 0) {
        this.goToStep(this.activeStepIndex - 1)
      }
    },

    selectBlock(id: string | null) {
      this.selectedSubcomponent = null
      this.activeGlossaryTermId = null
      if (id === null) {
        this.selectedBlockId = null
        return
      }
      const exists = this.activeModel.blocks.some(b => b.id === id)
      if (exists) {
        this.selectedBlockId = id
        this.selectedInputSourceId = null
        this.selectedOutputId = null
        this.isFlowPlaying = false
      }
    },

    hoverBlock(id: string | null) {
      this.hoveredBlockId = id
      if (id !== null) {
        this.hoveredInputSourceId = null
        this.hoveredOutputId = null
        this.hoveredSubcomponent = null
      } else if (
        this.hoveredInputSourceId === null &&
        this.hoveredOutputId === null &&
        this.hoveredSubcomponent === null
      ) {
        this.hoverPointer = null
      }
    },

    selectSubcomponent(meta: SubcomponentMeta | null) {
      this.activeGlossaryTermId = null
      if (meta === null) {
        this.selectedSubcomponent = null
        return
      }
      this.selectedSubcomponent = meta
      this.selectedBlockId = meta.blockId
      this.selectedInputSourceId = null
      this.selectedOutputId = null
      this.isFlowPlaying = false
      this.setBlockExpanded(meta.blockId, true)
      if (this.viewMode === 'canvas') {
        this.viewMode = 'split'
      }
    },

    hoverSubcomponent(meta: SubcomponentMeta | null) {
      this.hoveredSubcomponent = meta
      if (meta !== null) {
        this.hoveredBlockId = null
        this.hoveredInputSourceId = null
        this.hoveredOutputId = null
      } else if (
        this.hoveredBlockId === null &&
        this.hoveredInputSourceId === null &&
        this.hoveredOutputId === null
      ) {
        this.hoverPointer = null
      }
    },

    selectInputSource(id: InputSourceId | null) {
      this.selectedInputSourceId = id
      this.activeGlossaryTermId = null
      if (id !== null) {
        this.selectedBlockId = null
        this.selectedSubcomponent = null
        this.selectedOutputId = null
        this.isFlowPlaying = false
      }
    },

    hoverInputSource(id: InputSourceId | null) {
      this.hoveredInputSourceId = id
      if (id !== null) {
        this.hoveredBlockId = null
        this.hoveredOutputId = null
        this.hoveredSubcomponent = null
      } else if (
        this.hoveredBlockId === null &&
        this.hoveredOutputId === null &&
        this.hoveredSubcomponent === null
      ) {
        this.hoverPointer = null
      }
    },

    selectOutput(id: OutputId | null) {
      this.selectedOutputId = id
      this.activeGlossaryTermId = null
      if (id !== null) {
        this.selectedBlockId = null
        this.selectedSubcomponent = null
        this.selectedInputSourceId = null
        this.isFlowPlaying = false
        if (this.viewMode === 'canvas') {
          this.viewMode = 'split'
        }
      }
    },

    openGlossary(termId = 'index') {
      this.activeGlossaryTermId = termId
      if (this.viewMode === 'canvas') {
        this.viewMode = 'split'
      }
    },

    closeGlossary() {
      this.activeGlossaryTermId = null
    },

    selectCifPreset(id: string) {
      const preset = getCifPresetById(id)
      if (!preset) return
      this.selectedCifId = preset.id
      this.customCifName = ''
      this.cifText = preset.cifText
    },

    loadCustomCif(name: string, text: string) {
      this.selectedCifId = 'custom'
      this.customCifName = name
      this.cifText = text
    },

    selectTemplateCifPreset(id: string) {
      const preset = getCifPresetById(id)
      if (!preset) return
      this.selectedTemplateCifId = preset.id
      this.customTemplateCifName = null
      this.templateCifText = preset.cifText
    },

    loadCustomTemplateCif(name: string, text: string) {
      this.selectedTemplateCifId = 'custom'
      this.customTemplateCifName = name
      this.templateCifText = text
    },

    hoverOutput(id: OutputId | null) {
      this.hoveredOutputId = id
      if (id !== null) {
        this.hoveredBlockId = null
        this.hoveredInputSourceId = null
        this.hoveredSubcomponent = null
      } else if (
        this.hoveredBlockId === null &&
        this.hoveredInputSourceId === null &&
        this.hoveredSubcomponent === null
      ) {
        this.hoverPointer = null
      }
    },

    setHoverPointer(pos: { x: number; y: number } | null) {
      this.hoverPointer = pos
    },

    toggleFlow() {
      this.isFlowPlaying = !this.isFlowPlaying
    },

    setOverviewPauseProgress(progress: number) {
      this.overviewPauseProgress = Math.max(0, Math.min(1, progress))
    },

    setRecycleCycle(cycle: number) {
      this.recycleCycle = clampInt(cycle, 1, 10)
    },

    resetCamera() {
      this.cameraResetNonce += 1
    },

    setTheme(theme: VisualizerTheme) {
      this.theme = theme
    },

    toggleTheme() {
      this.theme = this.theme === 'light' ? 'dark' : 'light'
    },

    setViewMode(mode: VisualizerViewMode) {
      if (mode === 'compare' && this.compareSelectedIds.length < 2) {
        this.compareSelectedIds = MODELS.filter(m => m.status === 'available').map(m => m.id)
      }
      this.viewMode = mode
    },

    toggleCompareModel(modelId: string) {
      const target = getModelById(modelId)
      if (!target || target.status !== 'available') return

      if (this.viewMode !== 'compare') {
        if (modelId === this.activeModelId) {
          this.compareSelectedIds = MODELS.filter(m => m.status === 'available').map(m => m.id)
        } else {
          this.compareSelectedIds = [this.activeModelId, modelId]
        }
        this.viewMode = 'compare'
        return
      }

      if (this.compareSelectedIds.includes(modelId)) {
        if (this.compareSelectedIds.length <= 2) return
        this.compareSelectedIds = this.compareSelectedIds.filter(id => id !== modelId)
      } else {
        this.compareSelectedIds = [...this.compareSelectedIds, modelId]
      }
    },

    selectCompareRange(targetId: string) {
      const available = MODELS.filter(m => m.status === 'available')
      const anchorIdx = available.findIndex(m => m.id === this.activeModelId)
      const targetIdx = available.findIndex(m => m.id === targetId)
      if (anchorIdx === -1 || targetIdx === -1) return
      const start = Math.min(anchorIdx, targetIdx)
      const end = Math.max(anchorIdx, targetIdx)
      const rangeIds = available.slice(start, end + 1).map(m => m.id)
      if (rangeIds.length < 2) return
      this.compareSelectedIds = rangeIds
      this.viewMode = 'compare'
    },

    selectAllCompareModels() {
      this.compareSelectedIds = MODELS.filter(m => m.status === 'available').map(m => m.id)
    },

    setCompareModels(modelIds: string[]) {
      const available = MODELS.filter(m => m.status === 'available').map(m => m.id)
      const availableSet = new Set(available)
      const unique: string[] = []
      for (const id of modelIds) {
        if (availableSet.has(id) && !unique.includes(id)) {
          unique.push(id)
        }
      }
      if (unique.length < 2) {
        this.compareSelectedIds = available
      } else {
        this.compareSelectedIds = unique
        this.compareOrder = [...unique, ...available.filter(id => !unique.includes(id))]
      }
      this.viewMode = 'compare'
    },

    moveCompareModel(modelId: string, direction: 'up' | 'down') {
      const order = this.compareModels.map(m => m.id)
      const idx = order.indexOf(modelId)
      if (idx === -1) return
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1
      if (targetIdx < 0 || targetIdx >= order.length) return
      const next = [...order]
      const [moved] = next.splice(idx, 1)
      next.splice(targetIdx, 0, moved!)
      this.compareOrder = next
    },

    reorderCompareModels(fromIndex: number, toIndex: number) {
      const order = this.compareModels.map(m => m.id)
      if (
        fromIndex < 0 ||
        fromIndex >= order.length ||
        toIndex < 0 ||
        toIndex >= order.length ||
        fromIndex === toIndex
      ) {
        return
      }
      const next = [...order]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved!)
      this.compareOrder = next
    },

    resetCompareOrder() {
      const allIds = MODELS.filter(m => m.status === 'available').map(m => m.id)
      this.compareOrder = allIds
      this.compareSelectedIds = allIds
    },

    toggleBlockExpanded(id: string) {
      const block = this.activeModel.blocks.find(b => b.id === id)
      if (!block?.detailedSpec) return
      if (this.expandedBlockIds.includes(id)) {
        this.expandedBlockIds = this.expandedBlockIds.filter(x => x !== id)
        this.expandedStackBlockIds = this.expandedStackBlockIds.filter(x => x !== id)
        if (this.selectedSubcomponent?.blockId === id) {
          this.selectedSubcomponent = null
        }
        if (this.hoveredSubcomponent?.blockId === id) {
          this.hoveredSubcomponent = null
        }
      } else {
        this.expandedBlockIds = [...this.expandedBlockIds, id]
      }
    },

    setBlockExpanded(id: string, expanded: boolean) {
      const block = this.activeModel.blocks.find(b => b.id === id)
      if (!block?.detailedSpec) return
      const has = this.expandedBlockIds.includes(id)
      if (expanded && !has) {
        this.expandedBlockIds = [...this.expandedBlockIds, id]
      } else if (!expanded && has) {
        this.expandedBlockIds = this.expandedBlockIds.filter(x => x !== id)
        this.expandedStackBlockIds = this.expandedStackBlockIds.filter(x => x !== id)
        if (this.selectedSubcomponent?.blockId === id) {
          this.selectedSubcomponent = null
        }
        if (this.hoveredSubcomponent?.blockId === id) {
          this.hoveredSubcomponent = null
        }
      }
    },

    setBlockStackMulti(id: string, multi: boolean) {
      const block = this.activeModel.blocks.find(b => b.id === id)
      if (!block?.detailedSpec || (block.stackCount ?? 1) <= 1) return
      if (multi && !this.expandedBlockIds.includes(id)) {
        this.expandedBlockIds = [...this.expandedBlockIds, id]
      }
      const has = this.expandedStackBlockIds.includes(id)
      if (multi && !has) {
        this.expandedStackBlockIds = [...this.expandedStackBlockIds, id]
      } else if (!multi && has) {
        this.expandedStackBlockIds = this.expandedStackBlockIds.filter(x => x !== id)
      }
    },

    toggleBlockStackMulti(id: string) {
      this.setBlockStackMulti(id, !this.expandedStackBlockIds.includes(id))
    },

    toggleAllStacksMulti() {
      if (this.allStacksExpanded) {
        this.expandedStackBlockIds = []
        return
      }
      const stackIds = this.stackableBlockIds
      const expanded = new Set(this.expandedBlockIds)
      for (const id of stackIds) expanded.add(id)
      this.expandedBlockIds = [...expanded]
      this.expandedStackBlockIds = [...stackIds]
    },

    expandAllBlocks() {
      this.expandedBlockIds = [...this.expandableBlockIds]
    },

    collapseAllBlocks() {
      this.expandedBlockIds = []
      this.expandedStackBlockIds = []
      this.selectedSubcomponent = null
      this.hoveredSubcomponent = null
    },

    setDetailLevel(level: 'simplified' | 'detailed') {
      if (level === 'detailed') {
        this.expandAllBlocks()
      } else {
        this.collapseAllBlocks()
      }
    },

    toggleDetailLevel() {
      if (this.detailLevel === 'detailed') {
        this.collapseAllBlocks()
      } else {
        this.expandAllBlocks()
      }
    },

    toggleSidebar() {
      this.sidebarOpen = !this.sidebarOpen
    },

    setCommandPaletteOpen(open: boolean) {
      this.commandPaletteOpen = open
    },
  },
})
