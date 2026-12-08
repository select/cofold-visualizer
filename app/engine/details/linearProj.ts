import * as THREE from 'three'
import type { TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildLinearProj(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Entry stub
  ctx.addMiniArrow([-0.5 * sx, 0, 0], [-0.4 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)

  // Input s_input [449]
  ctx.addSlab(
    [-0.3 * sx, 0, 0],
    [0.18 * sx, 0.62 * sy, 0.4 * sz],
    'sequence',
    '#4f46e5',
    COND_SKY,
    0.96,
    {
      subcomponentKey: 's-input',
      label: 's_input [449]',
      topicId: 'input-embedder',
      codeRefKey: 'linear-s-init',
      color: '#4f46e5',
    }
  )
  ctx.addMiniLabel('s_input [449]', [-0.3 * sx, 0.38 * sy, 0.16 * sz], COND_SKY, 0.82, 's-input')

  // LinearNoBias Weight Matrix (449 -> 384)
  ctx.addMiniArrow([-0.2 * sx, 0, 0], [-0.09 * sx, 0, 0], ACT_GREEN, arrowW, undefined, 1)
  ctx.addSlab(
    [0, 0, 0],
    [0.16 * sx, 0.56 * sy, 0.44 * sz],
    'transformer',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'linear-s-init',
      label: 'LinearNoBias (449 → 384)',
      topicId: 'input-embedder',
      codeRefKey: 'linear-s-init',
      color: '#6366f1',
    }
  )
  ctx.addMiniLabel(
    'LinearNoBias (449 → 384)',
    [0, -0.36 * sy, 0.18 * sz],
    WEIGHT_INDIGO,
    0.82,
    'linear-s-init'
  )

  // Output s_init [384]
  ctx.addMiniArrow([0.09 * sx, 0, 0], [0.2 * sx, 0, 0], WEIGHT_INDIGO, arrowW, undefined, 1)
  ctx.addSlab(
    [0.3 * sx, 0, 0],
    [0.18 * sx, 0.56 * sy, 0.38 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 's-init',
      label: 's_init [384]',
      topicId: 'input-embedder',
      codeRefKey: 'linear-s-init',
      color: block.color,
    }
  )
  ctx.addMiniLabel('s_init [384]', [0.3 * sx, 0.36 * sy, 0.16 * sz], accent, 0.84, 's-init')

  // Exit stub
  ctx.addMiniArrow([0.4 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
}

export const linearProjPlugin: DetailBuilderPlugin = {
  kind: 'linear-proj',
  build(ctx, block) {
    buildLinearProj(ctx, block)
  },
}
