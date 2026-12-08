import type {
  DataFlowEdge,
  FoldingModelSpec,
  OutputId,
  StagePlateKind,
  StagePlateSpec,
  TensorBlock3D,
} from '~/types/architecture'
import { computeExpandedLayout, type LayoutBlockInput } from '~/engine/expandedLayout'

export const STAGE_GAP = 3.2
export const DEFAULT_STAGE_PAD_X = 1.5
export const DEFAULT_STAGE_PAD_Z = 1.2
export const DEFAULT_STAGE_FRONT_Z = 5.6
export const STAGE_HEADER_INSET_Z = 0.85
export const INTRA_STAGE_EXPAND_GAP = 1.4

export interface ComputedStagePlate {
  id: string
  title: string
  kind: StagePlateKind
  color: number
  outputId?: OutputId
  outputVisualKind?: string
  sourceBlockIds?: string[]
  extraSourceBlockIds?: string[]
  secondaryOutputs?: StagePlateSpec['secondaryOutputs']
  cx: number
  cz: number
  width: number
  depth: number
  xMin: number
  xMax: number
  zBack: number
  zFront: number
  headerZ: number
  phase: number
  waveWidth: number
  recyclePhase?: number
  blockIds: string[]
  stageShiftX: number
}

export interface StageLayoutResult {
  frontZ: number
  totalMinX: number
  totalMaxX: number
  totalWidth: number
  plates: ComputedStagePlate[]
  platesById: Map<string, ComputedStagePlate>
  blockPositions: Map<string, [number, number, number]>
  edgeControlPoints: Map<string, [number, number, number][]>
}

export interface ComputeStageLayoutParams {
  model: FoldingModelSpec
  activeSizes?: ReadonlyMap<string, [number, number, number]>
  /** Optional relative [minZ, maxZ] around block pos[2] (defaults to [-activeSz/2, activeSz/2]). */
  activeZBounds?: ReadonlyMap<string, [number, number]>
  expandedBlockIds?: ReadonlySet<string>
  stageGap?: number
  frontZ?: number
  centerX?: number
  anchor?: { blockId: string; worldX: number }
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function parseHexColor(color: string): number {
  const cleaned = color.trim().replace(/^#/, '')
  const parsed = Number.parseInt(cleaned, 16)
  return Number.isFinite(parsed) ? parsed : 0x3b82f6
}

function formatStageTitle(stageId: string): string {
  return stageId
    .split(/[-_]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function resolveStageSpecs(model: FoldingModelSpec): StagePlateSpec[] {
  if (model.stages && model.stages.length > 0) {
    return model.stages
  }

  const seen = new Set<string>()
  const orderedIds: string[] = []
  const firstColorByStage = new Map<string, number>()

  for (const block of model.blocks) {
    if (!seen.has(block.stageId)) {
      seen.add(block.stageId)
      orderedIds.push(block.stageId)
      firstColorByStage.set(block.stageId, parseHexColor(block.color))
    }
  }

  const count = orderedIds.length
  return orderedIds.map((stageId, index) => ({
    id: stageId,
    title: formatStageTitle(stageId),
    kind: 'stage' as const,
    color: firstColorByStage.get(stageId) ?? 0x3b82f6,
    blockStageIds: [stageId],
    phase: count <= 1 ? 0.5 : 0.1 + (index / (count - 1)) * 0.8,
    waveWidth: 0.1,
  }))
}

export function shiftEdgeControlPoints(
  edges: readonly DataFlowEdge[],
  blocks: readonly TensorBlock3D[],
  blockPositions: ReadonlyMap<string, [number, number, number]>
): Map<string, [number, number, number][]> {
  const rawPosById = new Map<string, [number, number, number]>()
  for (const b of blocks) {
    rawPosById.set(b.id, b.position)
  }

  const result = new Map<string, [number, number, number][]>()

  for (const edge of edges) {
    if (!edge.controlPoints || edge.controlPoints.length === 0) continue

    const rawFrom = rawPosById.get(edge.from)
    const rawTo = rawPosById.get(edge.to)
    const newFrom = blockPositions.get(edge.from)
    const newTo = blockPositions.get(edge.to)

    if (
      rawFrom === undefined ||
      rawTo === undefined ||
      newFrom === undefined ||
      newTo === undefined
    ) {
      result.set(
        edge.id,
        edge.controlPoints.map(([px, py, pz]) => [px, py, pz])
      )
      continue
    }

    const fromShiftX = newFrom[0] - rawFrom[0]
    const toShiftX = newTo[0] - rawTo[0]
    const fromShiftY = newFrom[1] - rawFrom[1]
    const toShiftY = newTo[1] - rawTo[1]
    const span = rawTo[0] - rawFrom[0]

    if (Math.abs(span) < 1e-3) {
      const avgShiftX = (fromShiftX + toShiftX) / 2
      const avgShiftY = (fromShiftY + toShiftY) / 2
      result.set(
        edge.id,
        edge.controlPoints.map(([px, py, pz]) => [px + avgShiftX, py + avgShiftY, pz])
      )
      continue
    }

    result.set(
      edge.id,
      edge.controlPoints.map(([px, py, pz]) => {
        const t = clamp01((px - rawFrom[0]) / span)
        const shiftX = fromShiftX + (toShiftX - fromShiftX) * t
        const shiftY = fromShiftY + (toShiftY - fromShiftY) * t
        return [px + shiftX, py + shiftY, pz]
      })
    )
  }

  return result
}

export interface StageGridItem {
  id: string
  col: number
  row?: number
  size: [number, number, number]
}

export function layoutStageGrid(
  items: readonly StageGridItem[],
  options: {
    colGap?: number
    rowGap?: number
    baseY?: number
    baseZ?: number
  } = {}
): Map<string, [number, number, number]> {
  const colGap = options.colGap ?? 1.6
  const rowGap = options.rowGap ?? 1.6
  const baseY = options.baseY ?? 0
  const baseZ = options.baseZ ?? 0

  const result = new Map<string, [number, number, number]>()
  if (items.length === 0) return result

  const colWidths = new Map<number, number>()
  const itemsByCol = new Map<number, StageGridItem[]>()

  for (const item of items) {
    const prevW = colWidths.get(item.col) ?? 0
    colWidths.set(item.col, Math.max(prevW, item.size[0]))
    const list = itemsByCol.get(item.col)
    if (list) {
      list.push(item)
    } else {
      itemsByCol.set(item.col, [item])
    }
  }

  const sortedCols = Array.from(colWidths.keys()).sort((a, b) => a - b)
  const colCenterX = new Map<number, number>()
  let cursorX = 0
  for (const col of sortedCols) {
    const w = colWidths.get(col)!
    colCenterX.set(col, cursorX + w / 2)
    cursorX += w + colGap
  }

  for (const col of sortedCols) {
    const cx = colCenterX.get(col)!
    const colItems = itemsByCol
      .get(col)!
      .slice()
      .sort((a, b) => (a.row ?? 0) - (b.row ?? 0))
    const totalHeight =
      colItems.reduce((sum, item) => sum + item.size[1], 0) +
      Math.max(0, colItems.length - 1) * rowGap
    let cursorY = baseY + totalHeight / 2
    for (const item of colItems) {
      const cy = cursorY - item.size[1] / 2
      result.set(item.id, [cx, cy, baseZ])
      cursorY -= item.size[1] + rowGap
    }
  }

  return result
}

interface InternalStageData {
  spec: StagePlateSpec
  index: number
  blocks: TensorBlock3D[]
  rawMinX: number
  localPositions: Map<string, [number, number, number]>
  contentMinX: number
  contentMaxX: number
  contentWidth: number
  plateWidth: number
  minBlockBackZ: number
}

export function computeStageLayout(params: ComputeStageLayoutParams): StageLayoutResult {
  const { model, activeSizes, activeZBounds, expandedBlockIds } = params
  const stageGap = params.stageGap ?? STAGE_GAP
  const stageSpecs = resolveStageSpecs(model)

  const getActiveSize = (block: TensorBlock3D): [number, number, number] => {
    return activeSizes?.get(block.id) ?? block.size
  }

  const getZBounds = (
    block: TensorBlock3D,
    activeSize: [number, number, number]
  ): [number, number] => {
    return activeZBounds?.get(block.id) ?? [-activeSize[2] / 2, activeSize[2] / 2]
  }

  const isBlockExpanded = (block: TensorBlock3D, activeSize: [number, number, number]): boolean => {
    if (expandedBlockIds) {
      return expandedBlockIds.has(block.id)
    }
    return (
      activeSize[0] > block.size[0] + 0.01 ||
      activeSize[1] > block.size[1] + 0.01 ||
      activeSize[2] > block.size[2] + 0.01
    )
  }

  const assignedBlockIds = new Set<string>()
  const stageBlocksList: TensorBlock3D[][] = stageSpecs.map(spec => {
    const matched: TensorBlock3D[] = []
    if (spec.blockIds && spec.blockIds.length > 0) {
      const wanted = new Set(spec.blockIds)
      for (const b of model.blocks) {
        if (wanted.has(b.id) && !assignedBlockIds.has(b.id)) {
          matched.push(b)
          assignedBlockIds.add(b.id)
        }
      }
    } else if (spec.blockStageIds && spec.blockStageIds.length > 0) {
      const wantedStages = new Set(spec.blockStageIds)
      for (const b of model.blocks) {
        if (wantedStages.has(b.stageId) && !assignedBlockIds.has(b.id)) {
          matched.push(b)
          assignedBlockIds.add(b.id)
        }
      }
    }
    return matched
  })

  let maxBlockFrontZ = -Infinity
  const stagesData: InternalStageData[] = []

  for (let i = 0; i < stageSpecs.length; i++) {
    const spec = stageSpecs[i]!
    const stageBlocks = stageBlocksList[i]!
    const padX = spec.padX ?? DEFAULT_STAGE_PAD_X
    const padZ = spec.padZ ?? DEFAULT_STAGE_PAD_Z

    if (stageBlocks.length === 0) {
      stagesData.push({
        spec,
        index: i,
        blocks: stageBlocks,
        rawMinX: 0,
        localPositions: new Map(),
        contentMinX: 0,
        contentMaxX: 0,
        contentWidth: 0,
        plateWidth: spec.minWidth ?? 5.0,
        minBlockBackZ: Infinity,
      })
      continue
    }

    let rawMinX = Infinity
    for (const b of stageBlocks) {
      rawMinX = Math.min(rawMinX, b.position[0] - b.size[0] / 2)
    }

    const layoutInputs: LayoutBlockInput[] = stageBlocks.map(b => {
      const activeSize = getActiveSize(b)
      return {
        id: b.id,
        basePosition: [b.position[0] - rawMinX, b.position[1], b.position[2]],
        baseSize: b.size,
        activeSize,
        isExpanded: isBlockExpanded(b, activeSize),
      }
    })

    const localPositions = computeExpandedLayout(layoutInputs, INTRA_STAGE_EXPAND_GAP)

    let contentMinX = Infinity
    let contentMaxX = -Infinity
    let minBlockBackZ = Infinity

    for (const b of stageBlocks) {
      const pos = localPositions.get(b.id)!
      const activeSize = getActiveSize(b)
      const [zMinOff, zMaxOff] = getZBounds(b, activeSize)
      contentMinX = Math.min(contentMinX, pos[0] - activeSize[0] / 2)
      contentMaxX = Math.max(contentMaxX, pos[0] + activeSize[0] / 2)
      minBlockBackZ = Math.min(minBlockBackZ, pos[2] + zMinOff - padZ)
      maxBlockFrontZ = Math.max(maxBlockFrontZ, pos[2] + zMaxOff + padZ)
    }

    const contentWidth = contentMaxX - contentMinX
    const plateWidth = Math.max(spec.minWidth ?? 0, contentWidth + 2 * padX)

    stagesData.push({
      spec,
      index: i,
      blocks: stageBlocks,
      rawMinX,
      localPositions,
      contentMinX,
      contentMaxX,
      contentWidth,
      plateWidth,
      minBlockBackZ,
    })
  }

  const frontZ = Math.max(params.frontZ ?? DEFAULT_STAGE_FRONT_Z, maxBlockFrontZ)
  const blockPositions = new Map<string, [number, number, number]>()

  for (const b of model.blocks) {
    if (!assignedBlockIds.has(b.id)) {
      blockPositions.set(b.id, [...b.position])
    }
  }

  const plates: ComputedStagePlate[] = []
  const stageCount = stagesData.length
  let cursorX = 0

  for (const st of stagesData) {
    const plateLeftX = cursorX
    const plateRightX = cursorX + st.plateWidth
    const cx = (plateLeftX + plateRightX) / 2
    cursorX = plateRightX + stageGap

    const depth =
      st.blocks.length > 0
        ? Math.max(st.spec.minDepth ?? 0, frontZ - st.minBlockBackZ)
        : (st.spec.minDepth ?? 6.4)
    const cz = frontZ - depth / 2
    const zBack = frontZ - depth
    const zFront = frontZ
    const headerZ = frontZ - STAGE_HEADER_INSET_Z

    let stageShiftX = 0
    if (st.blocks.length > 0) {
      const extraPad = (st.plateWidth - st.contentWidth) / 2
      stageShiftX = plateLeftX + extraPad - st.contentMinX - st.rawMinX
      for (const b of st.blocks) {
        const localPos = st.localPositions.get(b.id)!
        const worldX = plateLeftX + extraPad + (localPos[0] - st.contentMinX)
        blockPositions.set(b.id, [worldX, localPos[1], localPos[2]])
      }
    }

    const defaultPhase = stageCount <= 1 ? 0.5 : 0.1 + (st.index / (stageCount - 1)) * 0.8
    plates.push({
      id: st.spec.id,
      title: st.spec.title,
      kind: st.spec.kind,
      color: st.spec.color,
      outputId: st.spec.outputId,
      outputVisualKind: st.spec.outputVisualKind,
      sourceBlockIds: st.spec.sourceBlockIds,
      extraSourceBlockIds: st.spec.extraSourceBlockIds,
      secondaryOutputs: st.spec.secondaryOutputs,
      cx,
      cz,
      width: st.plateWidth,
      depth,
      xMin: plateLeftX,
      xMax: plateRightX,
      zBack,
      zFront,
      headerZ,
      phase: st.spec.phase ?? defaultPhase,
      waveWidth: st.spec.waveWidth ?? 0.1,
      recyclePhase: st.spec.recyclePhase,
      blockIds: st.blocks.map(b => b.id),
      stageShiftX,
    })
  }

  let totalMinX = plates.length > 0 ? plates[0]!.xMin : 0
  let totalMaxX = plates.length > 0 ? plates[plates.length - 1]!.xMax : 0

  let deltaX = 0
  if (params.anchor && assignedBlockIds.has(params.anchor.blockId)) {
    deltaX = params.anchor.worldX - blockPositions.get(params.anchor.blockId)![0]
  } else if (plates.length > 0) {
    const targetCenterX = params.centerX ?? 0
    deltaX = targetCenterX - (totalMinX + totalMaxX) / 2
  }

  if (deltaX !== 0) {
    for (const plate of plates) {
      plate.cx += deltaX
      plate.xMin += deltaX
      plate.xMax += deltaX
      if (plate.blockIds.length > 0) {
        plate.stageShiftX += deltaX
      }
    }
    for (const blockId of assignedBlockIds) {
      const pos = blockPositions.get(blockId)
      if (pos) {
        pos[0] += deltaX
      }
    }
    totalMinX += deltaX
    totalMaxX += deltaX
  }

  const platesById = new Map<string, ComputedStagePlate>()
  for (const plate of plates) {
    platesById.set(plate.id, plate)
  }

  const edgeControlPoints = shiftEdgeControlPoints(model.edges, model.blocks, blockPositions)

  return {
    frontZ,
    totalMinX,
    totalMaxX,
    totalWidth: totalMaxX - totalMinX,
    plates,
    platesById,
    blockPositions,
    edgeControlPoints,
  }
}
