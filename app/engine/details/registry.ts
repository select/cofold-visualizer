import type { DetailedBlockSpec, TensorBlock3D } from '~/types/architecture'
import { atomDecPlugin } from './atomDec'
import { conditioningPlugin } from './conditioning'
import { confidenceHeadsPlugin } from './confidenceHeads'
import { diffusionSamplerPlugin } from './diffusionSampler'
import { buildGenericSubStages } from './genericFallback'
import { ipaStructurePlugin } from './ipaStructure'
import { linearProjPlugin } from './linearProj'
import { msaBlockPlugin } from './msaBlock'
import { msaEmbedPlugin } from './msaEmbed'
import { multiheadAttnPlugin } from './multiheadAttn'
import { pairInitPlugin } from './pairInit'
import { pairStackPlugin } from './pairStack'
import { recycleGatePlugin } from './recycleGate'
import { refConformersPlugin } from './refConformers'
import { singleConcatPlugin } from './singleConcat'
import { tokenFeaturesPlugin } from './tokenFeatures'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

const BUILTIN_PLUGINS: readonly DetailBuilderPlugin[] = [
  multiheadAttnPlugin,
  pairStackPlugin,
  msaBlockPlugin,
  conditioningPlugin,
  atomDecPlugin,
  confidenceHeadsPlugin,
  tokenFeaturesPlugin,
  refConformersPlugin,
  singleConcatPlugin,
  linearProjPlugin,
  pairInitPlugin,
  recycleGatePlugin,
  msaEmbedPlugin,
  diffusionSamplerPlugin,
  ipaStructurePlugin,
]

export function createDefaultDetailRegistry(): Map<string, DetailBuilderPlugin> {
  const registry = new Map<string, DetailBuilderPlugin>()
  for (const plugin of BUILTIN_PLUGINS) {
    registry.set(plugin.kind, plugin)
  }
  return registry
}

export const detailPluginRegistry = createDefaultDetailRegistry()

export function registerDetailPlugin(
  plugin: DetailBuilderPlugin,
  registry: Map<string, DetailBuilderPlugin> = detailPluginRegistry
): void {
  registry.set(plugin.kind, plugin)
}

export function getDetailPlugin(
  kind: string,
  registry: Map<string, DetailBuilderPlugin> = detailPluginRegistry
): DetailBuilderPlugin | undefined {
  return registry.get(kind)
}

export function getDetailBaseSize(
  block: TensorBlock3D,
  spec: DetailedBlockSpec,
  registry: Map<string, DetailBuilderPlugin> = detailPluginRegistry
): [number, number, number] {
  const plugin = registry.get(spec.kind)
  if (plugin?.getBaseSize) {
    return plugin.getBaseSize(block, spec)
  }
  const [sx, sy, sz] = block.size
  return [Math.max(sx, 4.8), Math.max(sy, 2.0), Math.max(sz, 1.8)]
}

export function getDetailSlicePortY(
  spec: DetailedBlockSpec,
  baseH: number,
  registry: Map<string, DetailBuilderPlugin> = detailPluginRegistry
): number {
  const plugin = registry.get(spec.kind)
  if (plugin?.getSlicePortY) {
    return plugin.getSlicePortY(baseH)
  }
  return 0
}

export function buildDetailWithRegistry(
  ctx: DetailBuilderContext,
  block: TensorBlock3D,
  spec: DetailedBlockSpec,
  registry: Map<string, DetailBuilderPlugin> = detailPluginRegistry
): void {
  const plugin = registry.get(spec.kind)
  if (plugin) {
    plugin.build(ctx, block, spec)
    return
  }
  buildGenericSubStages(ctx, block, spec)
}
