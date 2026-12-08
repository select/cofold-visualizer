import * as THREE from 'three'
import type { TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY, TEAL_OPM } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildMsaEmbed(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Entry stubs: MSA rows (top), s_input (bottom)
  ctx.addMiniArrow(
    [-0.5 * sx, 0.2 * sy, 0],
    [-0.41 * sx, 0.2 * sy, 0],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.5 * sx, -0.22 * sy, 0],
    [-0.41 * sx, -0.22 * sy, 0],
    COND_SKY,
    arrowW,
    undefined,
    1
  )

  // 1. Subsample <= 1024 rows
  ctx.addSlab(
    [-0.32 * sx, 0.2 * sy, 0],
    [0.14 * sx, 0.3 * sy, 0.38 * sz],
    'msa',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'msa-subsample',
      label: 'Subsample (≤1024)',
      topicId: 'msa-embedder',
      codeRefKey: 'msa-subsample',
      color: block.color,
    }
  )
  ctx.addMiniLabel(
    'Subsample (≤1024)',
    [-0.32 * sx, 0.42 * sy, 0.14 * sz],
    accent,
    0.78,
    'msa-subsample'
  )

  // 2. Linear MSA (34 -> 64)
  ctx.addMiniArrow(
    [-0.24 * sx, 0.2 * sy, 0],
    [-0.14 * sx, 0.2 * sy, 0],
    ACT_GREEN,
    arrowW * 0.9,
    undefined,
    1
  )
  ctx.addSlab(
    [-0.05 * sx, 0.2 * sy, 0],
    [0.15 * sx, 0.28 * sy, 0.34 * sz],
    'transformer',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'msa-linear',
      label: 'Linear MSA (34→64)',
      topicId: 'msa-embedder',
      codeRefKey: 'msa-subsample',
      color: '#6366f1',
    }
  )
  ctx.addMiniLabel(
    'Linear MSA (34→64)',
    [-0.05 * sx, 0.42 * sy, 0.14 * sz],
    WEIGHT_INDIGO,
    0.78,
    'msa-linear'
  )

  // 3. Linear s_input (449 -> 64) + Unsqueeze
  ctx.addSlab(
    [-0.18 * sx, -0.22 * sy, 0],
    [0.22 * sx, 0.26 * sy, 0.34 * sz],
    'sequence',
    '#4f46e5',
    COND_SKY,
    0.96,
    {
      subcomponentKey: 'msa-s-input',
      label: 'Linear s_input (449→64)',
      topicId: 'msa-embedder',
      codeRefKey: 'msa-subsample',
      color: '#4f46e5',
    }
  )
  ctx.addMiniLabel(
    'Linear s_input (449→64)',
    [-0.18 * sx, -0.42 * sy, 0.14 * sz],
    COND_SKY,
    0.78,
    'msa-s-input'
  )

  // 4. Broadcast Add bar -> m_0 [N_msa, N_token, 64]
  ctx.addBar([0.13 * sx, 0, 0], [0.055 * sx, 0.56 * sy, 0.3 * sz], TEAL_OPM, 0.92, {
    subcomponentKey: 'msa-broadcast-add',
    label: 'Broadcast Add',
    topicId: 'msa-embedder',
    codeRefKey: 'msa-subsample',
    color: '#14b8a6',
  })
  ctx.addMiniLabel(
    'Broadcast Add',
    [0.13 * sx, -0.38 * sy, 0.16 * sz],
    TEAL_OPM,
    0.8,
    'msa-broadcast-add'
  )

  ctx.addMiniArrow(
    [0.03 * sx, 0.2 * sy, 0],
    [0.095 * sx, 0.08 * sy, 0],
    ACT_GREEN,
    arrowW * 0.9,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.06 * sx, -0.22 * sy, 0],
    [0.095 * sx, -0.08 * sy, 0],
    COND_SKY,
    arrowW * 0.9,
    undefined,
    1
  )

  ctx.addMiniArrow([0.165 * sx, 0, 0], [0.24 * sx, 0, 0], ACT_GREEN, arrowW, undefined, 1)
  ctx.addSlab(
    [0.34 * sx, 0, 0],
    [0.18 * sx, 0.58 * sy, 0.44 * sz],
    'msa',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'msa-m0',
      label: 'm_0 [N_msa, N, 64]',
      topicId: 'msa-embedder',
      codeRefKey: 'msa-subsample',
      color: block.color,
    }
  )
  ctx.addMiniLabel('m_0 [N_msa, N, 64]', [0.34 * sx, 0.38 * sy, 0.16 * sz], accent, 0.82, 'msa-m0')

  // Exit stub
  ctx.addMiniArrow([0.44 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
}

export const msaEmbedPlugin: DetailBuilderPlugin = {
  kind: 'msa-embed',
  build(ctx, block) {
    buildMsaEmbed(ctx, block)
  },
}
