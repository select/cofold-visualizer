import type * as THREE from 'three'
import type {
  DetailedBlockSpec,
  MatrixStyle,
  SubcomponentMeta,
  TensorBlock3D,
} from '~/types/architecture'

export interface DetailBuilderContext {
  addSlab(
    pos: [number, number, number],
    size: [number, number, number],
    style: MatrixStyle,
    colorHex: string,
    edgeColor: number,
    opacity?: number,
    sub?: Omit<SubcomponentMeta, 'blockId'>
  ): THREE.Mesh
  addBar(
    pos: [number, number, number],
    size: [number, number, number],
    colorHex: number,
    opacity?: number,
    sub?: Omit<SubcomponentMeta, 'blockId'>
  ): THREE.Mesh
  addMiniArrow(
    from: [number, number, number],
    to: [number, number, number],
    colorHex: number,
    width: number,
    controlPoints?: Array<[number, number, number]>,
    beadCount?: number,
    speed?: number
  ): void
  addMiniLabel(
    text: string,
    pos: [number, number, number],
    accentHex?: number,
    scaleMultiplier?: number,
    subcomponentKey?: string
  ): void
  addLoopBadge(text: string, pos: [number, number, number], scaleMultiplier?: number): void
}

export interface DetailBuilderPlugin {
  kind: string
  build(ctx: DetailBuilderContext, block: TensorBlock3D, spec: DetailedBlockSpec): void
  getBaseSize?(block: TensorBlock3D, spec: DetailedBlockSpec): [number, number, number]
  getSlicePortY?(baseH: number): number
}
