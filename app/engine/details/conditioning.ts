import * as THREE from 'three'
import type { TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY, PARAM_AMBER } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildConditioning(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.04, 0.07)

  // Entry stub
  ctx.addMiniArrow([-0.5 * sx, 0, 0], [-0.39 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)

  // Fourier Noise (256)
  ctx.addSlab(
    [-0.31 * sx, 0, 0],
    [0.15 * sx, 0.44 * sy, 0.42 * sz],
    'heatmap',
    '#ec4899',
    accent,
    0.96,
    {
      subcomponentKey: 'fourier-embedding',
      label: 'Fourier Embedding',
      topicId: 'fourier-embedding',
      codeRefKey: 'fourier-embedding',
      color: '#ec4899',
    }
  )
  ctx.addMiniLabel(
    'Fourier Embedding',
    [-0.31 * sx, 0.28 * sy, 0.14 * sz],
    accent,
    0.82,
    'fourier-embedding'
  )

  // RelPos + Trunk fusion slab
  ctx.addSlab(
    [0, 0, 0],
    [0.18 * sx, 0.56 * sy, 0.48 * sz],
    'pair',
    '#8b5cf6',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'relpos-trunk',
      label: 'Relative Position + Trunk',
      topicId: 'diffusion-conditioning',
      codeRefKey: 'relpos-trunk',
      color: '#8b5cf6',
    }
  )
  ctx.addMiniLabel(
    'Relative Position + Trunk',
    [0, -0.32 * sy, 0.16 * sz],
    WEIGHT_INDIGO,
    0.82,
    'relpos-trunk'
  )

  // Fourier -> RelPos + Trunk
  ctx.addMiniArrow([-0.23 * sx, 0, 0], [-0.095 * sx, 0, 0], COND_SKY, arrowW, undefined, 1)

  // AdaLN γ, β vertical projection bars (center-aligned along Y)
  ctx.addBar([0.3 * sx, 0, -0.14 * sz], [0.065 * sx, 0.56 * sy, 0.14 * sz], COND_SKY, 0.92, {
    subcomponentKey: 'adaln-scale',
    label: 'Adaptive LayerNorm Scale',
    topicId: 'adaln',
    codeRefKey: 'adaln-scale',
    color: '#38bdf8',
  })
  ctx.addBar([0.36 * sx, 0, 0.14 * sz], [0.065 * sx, 0.56 * sy, 0.14 * sz], PARAM_AMBER, 0.92, {
    subcomponentKey: 'adaln-shift',
    label: 'Adaptive LayerNorm Shift',
    topicId: 'adaln',
    codeRefKey: 'adaln-shift',
    color: '#f59e0b',
  })
  ctx.addMiniLabel(
    'Adaptive LayerNorm Scale',
    [0.28 * sx, 0.32 * sy, -0.14 * sz],
    COND_SKY,
    0.8,
    'adaln-scale'
  )
  ctx.addMiniLabel(
    'Adaptive LayerNorm Shift',
    [0.36 * sx, -0.32 * sy, 0.14 * sz],
    PARAM_AMBER,
    0.8,
    'adaln-shift'
  )

  ctx.addMiniArrow(
    [0.095 * sx, 0.04 * sy, -0.04 * sz],
    [0.265 * sx, 0, -0.14 * sz],
    COND_SKY,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [0.095 * sx, -0.04 * sy, 0.04 * sz],
    [0.325 * sx, 0, 0.14 * sz],
    WEIGHT_INDIGO,
    arrowW,
    undefined,
    1
  )

  // Exit stubs
  ctx.addMiniArrow([0.335 * sx, 0, -0.14 * sz], [0.5 * sx, 0, 0], COND_SKY, arrowW, undefined, 1)
  ctx.addMiniArrow([0.395 * sx, 0, 0.14 * sz], [0.5 * sx, 0, 0], COND_SKY, arrowW, undefined, 0)
}

export const conditioningPlugin: DetailBuilderPlugin = {
  kind: 'conditioning',
  build(ctx, block) {
    buildConditioning(ctx, block)
  },
}
