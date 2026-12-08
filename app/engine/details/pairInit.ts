import * as THREE from 'three'
import type { TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY, PARAM_AMBER, TEAL_OPM } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildPairInit(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Entry stub
  ctx.addMiniArrow(
    [-0.5 * sx, 0.14 * sy, 0],
    [-0.41 * sx, 0.14 * sy, 0],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )

  // 1. Symmetric Linear z_i (row) and Linear z_j (col)
  const linearIjSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'outer-sum-pair',
    label: 'Linear z_i + z_j',
    topicId: 'pair-init',
    codeRefKey: 'outer-sum-pair',
    color: '#6366f1',
  }
  ctx.addSlab(
    [-0.33 * sx, 0.24 * sy, -0.1 * sz],
    [0.14 * sx, 0.22 * sy, 0.28 * sz],
    'sequence',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    linearIjSub
  )
  ctx.addSlab(
    [-0.33 * sx, 0, 0.1 * sz],
    [0.14 * sx, 0.22 * sy, 0.28 * sz],
    'sequence',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    linearIjSub
  )
  ctx.addMiniLabel(
    'Linear z_i + z_j',
    [-0.33 * sx, 0.42 * sy, 0.06 * sz],
    WEIGHT_INDIGO,
    0.8,
    'outer-sum-pair'
  )

  // Outer Sum bar
  ctx.addBar([-0.14 * sx, 0.12 * sy, 0], [0.055 * sx, 0.4 * sy, 0.28 * sz], TEAL_OPM, 0.92, {
    subcomponentKey: 'outer-sum-op',
    label: 'Outer Sum',
    topicId: 'pair-init',
    codeRefKey: 'outer-sum-pair',
    color: '#14b8a6',
  })
  ctx.addMiniLabel('Outer Sum', [-0.14 * sx, 0.38 * sy, 0.14 * sz], TEAL_OPM, 0.8, 'outer-sum-op')
  ctx.addMiniArrow(
    [-0.25 * sx, 0.24 * sy, -0.1 * sz],
    [-0.175 * sx, 0.16 * sy, 0],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.25 * sx, 0, 0.1 * sz],
    [-0.175 * sx, 0.08 * sy, 0],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    0
  )

  // 2. RelPosEnc + Token Bonds at bottom
  ctx.addSlab(
    [-0.24 * sx, -0.28 * sy, -0.06 * sz],
    [0.16 * sx, 0.22 * sy, 0.3 * sz],
    'heatmap',
    '#0ea5e9',
    COND_SKY,
    0.96,
    {
      subcomponentKey: 'relpos-encoding',
      label: 'RelPos Enc (i, j)',
      topicId: 'relpos',
      codeRefKey: 'relpos-encoding',
      color: '#0ea5e9',
    }
  )
  ctx.addMiniLabel(
    'RelPos Enc (i, j)',
    [-0.24 * sx, -0.44 * sy, 0.12 * sz],
    COND_SKY,
    0.78,
    'relpos-encoding'
  )

  ctx.addSlab(
    [0.02 * sx, -0.28 * sy, 0.08 * sz],
    [0.14 * sx, 0.22 * sy, 0.28 * sz],
    'local-window',
    '#f59e0b',
    PARAM_AMBER,
    0.96,
    {
      subcomponentKey: 'token-bonds',
      label: 'Token Bonds',
      topicId: 'pair-init',
      codeRefKey: 'outer-sum-pair',
      color: '#f59e0b',
    }
  )
  ctx.addMiniLabel(
    'Token Bonds',
    [0.02 * sx, -0.44 * sy, 0.16 * sz],
    PARAM_AMBER,
    0.78,
    'token-bonds'
  )

  // 3. Pair Add + z_init [N, N, 128]
  ctx.addSlab(
    [0.04 * sx, 0.12 * sy, 0],
    [0.18 * sx, 0.36 * sy, 0.38 * sz],
    'pair',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'pair-add',
      label: 'Pair Add',
      topicId: 'pair-init',
      codeRefKey: 'outer-sum-pair',
      color: block.color,
    }
  )
  ctx.addMiniArrow(
    [-0.105 * sx, 0.12 * sy, 0],
    [-0.055 * sx, 0.12 * sy, 0],
    TEAL_OPM,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.15 * sx, -0.24 * sy, -0.04 * sz],
    [0, -0.06 * sy, 0],
    COND_SKY,
    arrowW * 0.85,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [0.095 * sx, -0.24 * sy, 0.06 * sz],
    [0.22 * sx, -0.04 * sy, 0],
    PARAM_AMBER,
    arrowW * 0.85,
    undefined,
    0
  )

  // Final z_init slab
  ctx.addMiniArrow(
    [0.14 * sx, 0.12 * sy, 0],
    [0.23 * sx, 0.06 * sy, 0],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addSlab(
    [0.33 * sx, 0.02 * sy, 0],
    [0.18 * sx, 0.56 * sy, 0.44 * sz],
    'pair',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'z-init',
      label: 'z_init [128]',
      topicId: 'pair-init',
      codeRefKey: 'outer-sum-pair',
      color: block.color,
    }
  )
  ctx.addMiniLabel('z_init [128]', [0.33 * sx, 0.36 * sy, 0.18 * sz], accent, 0.84, 'z-init')

  // Exit stub
  ctx.addMiniArrow(
    [0.43 * sx, 0.02 * sy, 0],
    [0.5 * sx, 0.02 * sy, 0],
    ACT_GREEN,
    arrowW * 1.1,
    undefined,
    1
  )
}

export const pairInitPlugin: DetailBuilderPlugin = {
  kind: 'pair-init',
  build(ctx, block) {
    buildPairInit(ctx, block)
  },
}
