import * as THREE from 'three'
import type { TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY, PARAM_AMBER } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildSingleConcat(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Two entry stubs: pooled atom embeddings (top) + f_token (bottom)
  ctx.addMiniArrow(
    [-0.5 * sx, 0.22 * sy, 0],
    [-0.39 * sx, 0.22 * sy, 0],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.5 * sx, -0.22 * sy, 0],
    [-0.39 * sx, -0.22 * sy, 0],
    COND_SKY,
    arrowW,
    undefined,
    1
  )

  // Atom Scatter Mean [384]
  ctx.addSlab(
    [-0.26 * sx, 0.22 * sy, -0.06 * sz],
    [0.22 * sx, 0.3 * sy, 0.36 * sz],
    'local-window',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'atom-scatter-mean',
      label: 'Atom Scatter Mean [384]',
      topicId: 'atom-attention-encoder',
      codeRefKey: 'atom-scatter-mean',
      color: '#6366f1',
    }
  )
  ctx.addMiniLabel(
    'Atom Scatter Mean [384]',
    [-0.26 * sx, 0.44 * sy, 0.1 * sz],
    WEIGHT_INDIGO,
    0.8,
    'atom-scatter-mean'
  )

  // Token Features [65]
  ctx.addSlab(
    [-0.26 * sx, -0.22 * sy, 0.06 * sz],
    [0.16 * sx, 0.26 * sy, 0.32 * sz],
    'sequence',
    '#3b82f6',
    COND_SKY,
    0.96,
    {
      subcomponentKey: 'token-features',
      label: 'Token Features [65]',
      topicId: 'token-features',
      codeRefKey: 'token-features',
      color: '#3b82f6',
    }
  )
  ctx.addMiniLabel(
    'Token Features [65]',
    [-0.26 * sx, -0.42 * sy, 0.14 * sz],
    COND_SKY,
    0.8,
    'token-features'
  )

  // Concatenation bar
  ctx.addBar([0.02 * sx, 0, 0], [0.06 * sx, 0.6 * sy, 0.32 * sz], PARAM_AMBER, 0.92, {
    subcomponentKey: 'single-concat-op',
    label: 'Concat (384 + 65)',
    topicId: 'input-embedder',
    codeRefKey: 'linear-s-init',
    color: '#f59e0b',
  })
  ctx.addMiniLabel(
    'Concat (384 + 65)',
    [0.02 * sx, 0.38 * sy, 0.16 * sz],
    PARAM_AMBER,
    0.82,
    'single-concat-op'
  )

  ctx.addMiniArrow(
    [-0.14 * sx, 0.22 * sy, -0.06 * sz],
    [-0.015 * sx, 0.08 * sy, 0],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.17 * sx, -0.22 * sy, 0.06 * sz],
    [-0.015 * sx, -0.08 * sy, 0],
    COND_SKY,
    arrowW,
    undefined,
    1
  )

  // Output s_input [N_token, 449]
  ctx.addMiniArrow([0.055 * sx, 0, 0], [0.18 * sx, 0, 0], ACT_GREEN, arrowW, undefined, 1)
  ctx.addSlab(
    [0.3 * sx, 0, 0],
    [0.22 * sx, 0.64 * sy, 0.44 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 's-input',
      label: 's_input [449]',
      topicId: 'input-embedder',
      codeRefKey: 'linear-s-init',
      color: block.color,
    }
  )
  ctx.addMiniLabel('s_input [449]', [0.3 * sx, -0.38 * sy, 0.18 * sz], accent, 0.84, 's-input')

  // Exit stub
  ctx.addMiniArrow([0.42 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
}

export const singleConcatPlugin: DetailBuilderPlugin = {
  kind: 'single-concat',
  build(ctx, block) {
    buildSingleConcat(ctx, block)
  },
}
