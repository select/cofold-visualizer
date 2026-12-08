export type TensorCategory =
  | 'input'
  | 'embedder'
  | 'template'
  | 'msa'
  | 'pair'
  | 'single'
  | 'diffusion'
  | 'atoms'
  | 'head'

export type MatrixStyle =
  | 'sequence'
  | 'pair'
  | 'msa'
  | 'local-window'
  | 'transformer'
  | 'heatmap'
  | 'point-cloud'

export interface CodeRef {
  file: string
  url: string
  symbol?: string
  startLine?: number
  contextBefore?: string[]
  snippet?: string[]
  contextAfter?: string[]
}

export type KnownDetailedKind =
  | 'multihead-attn'
  | 'pair-stack'
  | 'msa-block'
  | 'conditioning'
  | 'atom-dec'
  | 'confidence-heads'
  | 'token-features'
  | 'ref-conformers'
  | 'single-concat'
  | 'linear-proj'
  | 'pair-init'
  | 'recycle-gate'
  | 'msa-embed'
  | 'diffusion-sampler'

export type DetailedKind = KnownDetailedKind | (string & {})

export interface DetailedBlockSpec {
  kind: DetailedKind
  heads?: number
  dHead?: number
  normType?: 'LayerNorm' | 'AdaLN'
  subStages: string[]
}

export type ExternalInputVisualKind =
  | 'sequence-helix'
  | 'small-molecule'
  | 'msa-sheet'
  | 'template-cif'
  | 'generic'

export interface ExternalInputAttachment {
  /** Visual glyph style to render beside the block */
  kind: ExternalInputVisualKind | (string & {})
  /** InputSourceId(s) represented by this external input */
  inputSourceIds: InputSourceId[]
  /** Target StagePlateSpec id where the external glyph is anchored */
  plateId?: string
  /** Overview wave phase (falls back to target plate's phase) */
  phase?: number
  /** Optional trunk-cycle glow phase */
  cyclePhase?: number
  /** Local X center of the glyph relative to the block before plate shifting */
  glyphCenterX?: number
  /** Optional local Y offset applied to the external glyph and its label/hitbox */
  glyphOffsetY?: number
  /** Optional local Y offset applied to the connector arrow endpoint on the block face */
  arrowEndOffsetY?: number
  /** Local peer position offset [dx, dy, dz] from block center for edge-port ordering */
  portPeerOffset?: [number, number, number]
}

export interface SliceInteractionConfig {
  mode: 'trunk-pair' | 'diffusion-steps' | 'stack'
  totalSteps?: number
  defaultStep?: number
}

export interface TensorBlock3D {
  id: string
  label: string
  shortLabel: string
  stageId: string
  category: TensorCategory
  shape: string
  dims: string[]
  position: [number, number, number]
  size: [number, number, number]
  stackCount?: number
  color: string
  matrixStyle: MatrixStyle
  description: string
  formula?: string
  codeRef?: CodeRef
  params?: Record<string, string | number>
  detailedSpec?: DetailedBlockSpec
  /** Overview wave highlight center [0..1] */
  wavePhase?: number
  /** Trunk recycle loop highlight center [0..1] */
  recyclePhase?: number
  /** Whether this block belongs to the recycling trunk */
  isTrunk?: boolean
  /** Declarative external input attachment rendered beside this block */
  externalInputs?: ExternalInputAttachment
  /** Label placement relative to block ('top' default) */
  labelPlacement?: 'top' | 'bottom'
  /** Custom label offset [x, extraYFromHalfHeight, z] */
  labelOffset?: [number, number, number]
  /** Interactive slice scrubbing / pop-out behavior */
  sliceInteraction?: SliceInteractionConfig
}

export type DataFlowEdgeKind = 'forward' | 'residual' | 'recycle' | 'conditioning' | 'pair-bias'

export interface DataFlowEdge {
  id: string
  from: string
  to: string
  kind: DataFlowEdgeKind
  label?: string
  controlPoints?: [number, number, number][]
  /** Overview wave highlight center [0..1] */
  wavePhase?: number
  /** Port ordering priority at source/target block faces */
  portPriority?: 'top' | 'bottom'
  /** Skip assigning an outgoing port slot on the source block */
  skipSourcePort?: boolean
  /** Skip assigning an incoming port slot on the target block */
  skipTargetPort?: boolean
  /** Curve routing style */
  routingStyle?: 'standard' | 'underpass' | 'recycle-main' | 'recycle-merge' | 'branch-split'
  /** Target edge ID to merge into when routingStyle === 'recycle-merge' */
  mergeTargetEdgeId?: string
  /** Parent edge ID to fork from when routingStyle === 'branch-split' */
  branchSourceEdgeId?: string
  /** Normalized arc-length parameter [0..1] along branchSourceEdgeId where the branch splits */
  branchSplitT?: number
  /** Whether to draw an arrowhead at the target (default true) */
  arrowhead?: boolean
  /** Custom perpendicular offset for edge label sprite (default 0.65) */
  labelOffset?: number
  /** Whether this edge dynamically links active slices (e.g. pair-bias) */
  dynamicSliceLink?: boolean
}

export type CalloutTone = 'neutral' | 'blue' | 'purple' | 'green' | 'amber'

export type InteractiveHint = 'cycle'

export interface WalkthroughStep {
  id: string
  index: number
  chapterGroup: string
  icon: string
  title: string
  subtitle: string
  summary: string
  callout: {
    icon: string
    tone: CalloutTone
    text: string
  }
  details: Array<{
    title: string
    body: string
  }>
  formula?: string
  properties: Array<{
    label: string
    value: string
    mono?: boolean
  }>
  codeRef?: CodeRef
  focusBlockIds: string[]
  highlightEdgeIds: string[]
  camera: {
    position: [number, number, number]
    target: [number, number, number]
  }
  interactiveHint?: InteractiveHint | null
}

export type KnownInputSourceId =
  | 'dna-sequence'
  | 'protein-sequence'
  | 'small-molecule'
  | 'msa-a3m'
  | 'template-cif'

export type InputSourceId = KnownInputSourceId | (string & {})

export interface InputSourceSpec {
  id: InputSourceId
  label: string
  shortLabel: string
  subtitle: string
  targetBlockId: string
  color: string
  formatBadge: string
  description: string
  references?: Array<{
    label: string
    url: string
  }>
}

export type KnownOutputId = 'cif-structure' | 'confidence-scores' | 'affinity-scores'

export type OutputId = KnownOutputId | (string & {})

export interface OutputSpec {
  id: OutputId
  label: string
  subtitle: string
  color: string
  formatBadge: string
  description: string
  sourceBlockIds: string[]
  references?: Array<{
    label: string
    url: string
  }>
}

export interface SubcomponentMeta {
  /** Unique key within the parent block, e.g. 'query-weights' */
  subcomponentKey: string
  /** Parent block id, e.g. 'pairformer-single' */
  blockId: string
  /** Human-readable display label, e.g. 'Query Weights' */
  label: string
  /** Shared conceptual documentation topic id, e.g. 'qkv-projections' */
  topicId: string
  /** Key into the subcomponent CodeRef registry, e.g. 'query-weights' */
  codeRefKey: string
  /** Optional accent hex color for UI pills/badges */
  color?: string
}

export type SubcomponentVisualKind =
  | 'layernorm-variants'
  | 'qkv-projection-diagram'
  | 'triangle-update-diagram'
  | 'swiglu-gate-diagram'
  | 'edm-schedule-curve'
  | 'distogram-diagram'

export interface SubcomponentTopicSpec {
  id: string
  title: string
  subtitle: string
  icon: string
  summary: string
  formula?: string
  callout?: {
    icon: string
    tone: CalloutTone
    text: string
  }
  visual?: SubcomponentVisualKind
  details: Array<{
    title: string
    body: string
  }>
}

export type StagePlateKind = 'external-input' | 'stage' | 'external-output'

export interface StagePlateSpec {
  id: string
  title: string
  kind: StagePlateKind
  /** Hex color number (e.g. 0x9333ea) */
  color: number
  /** Block `stageId`s grouped onto this plate (for kind === 'stage') */
  blockStageIds?: string[]
  /** Optional explicit block IDs override (takes precedence if provided) */
  blockIds?: string[]
  /** For external-output plates: which OutputId visual sits on this plate */
  outputId?: OutputId
  /** Visual kind for external-output plates (defaults to outputId if known, else 'generic') */
  outputVisualKind?:
    | 'cif-structure'
    | 'confidence-scores'
    | 'affinity-scores'
    | 'generic'
    | (string & {})
  /** Optional source block IDs feeding an external-output plate */
  sourceBlockIds?: string[]
  /** Optional secondary source block IDs feeding an extra arrow into an external-output plate */
  extraSourceBlockIds?: string[]
  /** Optional additional outputs stacked vertically on the same external-output plate */
  secondaryOutputs?: Array<{
    outputId: OutputId
    outputVisualKind?:
      | 'cif-structure'
      | 'confidence-scores'
      | 'affinity-scores'
      | 'generic'
      | (string & {})
    sourceBlockIds?: string[]
  }>
  /** Minimum plate width/depth (required for external plates with no TensorBlock3D children) */
  minWidth?: number
  minDepth?: number
  /** Horizontal/depth padding around contained blocks (defaults: padX = 1.5, padZ = 1.2) */
  padX?: number
  padZ?: number
  /** Overview wave highlight timing (optional; auto-distributed evenly if omitted) */
  phase?: number
  waveWidth?: number
  /** Optional trunk recycle wave peak center (e.g. 0.24, 0.52) */
  recyclePhase?: number
}

export interface WaveDwellSegment {
  /** Transition [start, end] in normalized wave time [0..1] */
  transition: [number, number]
  /** Speed scale after this transition */
  scale: number
}

export interface OverviewWaveConfig {
  /** Normalized [start, end] window of the recycling/trunk loop, e.g. [0.26, 0.64] */
  trunkWindow?: [number, number]
  /** Number of visual cycles in the trunk loop (default 3) */
  trunkCycles?: number
  /** Normalized [start, end] within a single cycle for trunk slice sweep */
  trunkSliceWindow?: [number, number]
  /** Normalized [start, end] window for diffusion step sweep */
  diffusionWindow?: [number, number]
  /** Initial speed scale before any dwell transitions (default 1.0) */
  initialDwellScale?: number
  /** Ordered dwell transitions along activeWaveT */
  dwellSegments?: WaveDwellSegment[]
  /** Cycle glow center for recycle edges (default 0.76) */
  recycleEdgePhase?: number
}

export interface RecycleConfig {
  gateBlockId: string
  badgeLabel: string
  badgePosition?: [number, number, number]
  cycleCount?: number
  defaultCycle?: number
}

export type ModelStatus = 'available' | 'coming-soon'

export interface FoldingModelSpec {
  id: string
  name: string
  shortName: string
  version: string
  status: ModelStatus
  tagline: string
  description: string
  repoUrl: string
  paperUrl: string
  papers?: Array<{
    label: string
    url: string
  }>
  tags: string[]
  stats: Array<{
    label: string
    value: string
  }>
  /** Horizontal center X for stage layout (default 0) */
  sceneCenterX?: number
  /** Overview wave & dwell timing configuration */
  waveConfig?: OverviewWaveConfig
  /** Recycling loop badge & gate configuration */
  recycleConfig?: RecycleConfig
  stages?: StagePlateSpec[]
  blocks: TensorBlock3D[]
  edges: DataFlowEdge[]
  steps: WalkthroughStep[]
}
