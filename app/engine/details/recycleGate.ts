import * as THREE from 'three'
import type { MatrixStyle, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, PARAM_AMBER } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildRecycleGate(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Dual parallel tracks: Single s (top) and Pair z (bottom)
  const tracks: Array<{
    name: string
    y: number
    style: MatrixStyle
    color: string
    hex: number
  }> = [
    {
      name: 's_prev → LN → Linear',
      y: 0.22 * sy,
      style: 'sequence',
      color: '#a855f7',
      hex: 0xa855f7,
    },
    {
      name: 'z_prev → LN → Linear',
      y: -0.22 * sy,
      style: 'pair',
      color: '#9333ea',
      hex: WEIGHT_INDIGO,
    },
  ]

  for (const t of tracks) {
    // Entry stub
    ctx.addMiniArrow([-0.5 * sx, t.y, 0], [-0.4 * sx, t.y, 0], ACT_GREEN, arrowW, undefined, 1)

    // LayerNorm slab
    ctx.addSlab(
      [-0.32 * sx, t.y, 0],
      [0.12 * sx, 0.28 * sy, 0.34 * sz],
      t.style,
      t.color,
      0x64748b,
      0.96,
      {
        subcomponentKey: 'recycle-layernorm',
        label: 'LayerNorm (s, z)',
        topicId: 'recycling',
        codeRefKey: 'recycle-layernorm',
        color: '#64748b',
      }
    )
    // Recycle Linear gate
    ctx.addSlab(
      [-0.1 * sx, t.y, 0],
      [0.14 * sx, 0.28 * sy, 0.34 * sz],
      'transformer',
      '#f59e0b',
      PARAM_AMBER,
      0.96,
      {
        subcomponentKey: 'recycle-linear',
        label: 'Recycle Linear',
        topicId: 'recycling',
        codeRefKey: 'recycle-layernorm',
        color: '#f59e0b',
      }
    )
    // Residual Add bar (+ s_init / + z_init)
    ctx.addBar([0.11 * sx, t.y, 0], [0.055 * sx, 0.32 * sy, 0.28 * sz], accent, 0.92, {
      subcomponentKey: 'recycle-residual-add',
      label: 'Residual Add (+ init)',
      topicId: 'recycling',
      codeRefKey: 'recycle-layernorm',
      color: block.color,
    })
    // Output slab
    ctx.addSlab(
      [0.31 * sx, t.y, 0],
      [0.16 * sx, 0.3 * sy, 0.36 * sz],
      t.style,
      t.color,
      t.hex,
      0.96,
      {
        subcomponentKey: 'recycle-output',
        label: '10× Cycle Output',
        topicId: 'recycling',
        codeRefKey: 'recycle-layernorm',
        color: '#a855f7',
      }
    )

    ctx.addMiniArrow(
      [-0.25 * sx, t.y, 0],
      [-0.18 * sx, t.y, 0],
      ACT_GREEN,
      arrowW * 0.9,
      undefined,
      1
    )
    ctx.addMiniArrow(
      [-0.02 * sx, t.y, 0],
      [0.075 * sx, t.y, 0],
      PARAM_AMBER,
      arrowW * 0.9,
      undefined,
      1
    )
    ctx.addMiniArrow(
      [0.145 * sx, t.y, 0],
      [0.22 * sx, t.y, 0],
      ACT_GREEN,
      arrowW * 0.9,
      undefined,
      1
    )
    ctx.addMiniArrow([0.4 * sx, t.y, 0], [0.5 * sx, t.y, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
  }

  // Labels placed cleanly without overlap
  ctx.addMiniLabel(
    'LayerNorm (s, z)',
    [-0.32 * sx, 0.42 * sy, 0.14 * sz],
    0x64748b,
    0.8,
    'recycle-layernorm'
  )
  ctx.addMiniLabel(
    'Recycle Linear',
    [-0.1 * sx, -0.42 * sy, 0.14 * sz],
    PARAM_AMBER,
    0.8,
    'recycle-linear'
  )
  ctx.addMiniLabel(
    'Residual Add (+ init)',
    [0.11 * sx, 0.42 * sy, 0.14 * sz],
    accent,
    0.8,
    'recycle-residual-add'
  )
  ctx.addMiniLabel(
    '10× Cycle Output',
    [0.31 * sx, -0.42 * sy, 0.14 * sz],
    WEIGHT_INDIGO,
    0.82,
    'recycle-output'
  )
}

export const recycleGatePlugin: DetailBuilderPlugin = {
  kind: 'recycle-gate',
  build(ctx, block) {
    buildRecycleGate(ctx, block)
  },
}
