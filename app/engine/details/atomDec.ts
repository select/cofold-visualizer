import * as THREE from 'three'
import type { DetailedBlockSpec, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, COND_SKY } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildAtomDec(ctx: DetailBuilderContext, block: TensorBlock3D, spec: DetailedBlockSpec) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const zSpan = Math.max(sz * 0.66, 0.6)
  const headD = Math.max(0.055, sz * 0.085)
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Entry stub -> Token->Atom
  ctx.addMiniArrow(
    [-0.5 * sx, 0.04 * sy, 0],
    [-0.42 * sx, 0.04 * sy, 0],
    ACT_GREEN,
    arrowW * 1.1,
    undefined,
    1
  )

  // Token->Atom broadcast
  ctx.addSlab(
    [-0.36 * sx, 0.04 * sy, 0],
    [0.1 * sx, 0.56 * sy, 0.4 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'token-to-atom-broadcast',
      label: 'Token to Atom Broadcast',
      topicId: 'atom-attention-decoder',
      codeRefKey: 'token-to-atom-broadcast',
      color: block.color,
    }
  )
  ctx.addMiniLabel(
    'Token to Atom Broadcast',
    [-0.36 * sx, 0.3 * sy, 0.14 * sz],
    accent,
    0.82,
    'token-to-atom-broadcast'
  )

  // AdaLN bar + arrow from Token->Atom + q_skip merge arrow
  ctx.addBar([-0.19 * sx, 0, 0], [0.05 * sx, 0.56 * sy, 0.24 * sz], COND_SKY, 0.92, {
    subcomponentKey: 'adaptive-layer-norm',
    label: 'Adaptive LayerNorm',
    topicId: 'adaln',
    codeRefKey: 'adaptive-layer-norm',
    color: '#38bdf8',
  })
  ctx.addMiniArrow(
    [-0.305 * sx, 0.04 * sy, 0],
    [-0.22 * sx, 0.02 * sy, 0],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniLabel(
    'Adaptive LayerNorm',
    [-0.19 * sx, -0.3 * sy, 0.14 * sz],
    COND_SKY,
    0.82,
    'adaptive-layer-norm'
  )

  // 4 Fanned Local Attn heads (32×128 wide local-window bands)
  const localAttnSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'local-attention',
    label: `${spec.heads ?? 4}× Local Attention`,
    topicId: 'local-atom-attention',
    codeRefKey: 'local-attention',
    color: block.color,
  }
  for (let h = 0; h < 4; h++) {
    const z = (-0.5 + h / 3) * zSpan
    ctx.addSlab(
      [0.06 * sx, 0, z],
      [0.24 * sx, 0.36 * sy, headD],
      'local-window',
      block.color,
      accent,
      0.96,
      localAttnSub
    )
    ctx.addMiniArrow(
      [-0.16 * sx, 0, z * 0.3],
      [-0.065 * sx, 0, z],
      ACT_GREEN,
      arrowW * 0.8,
      undefined,
      h % 2 === 0 ? 1 : 0
    )
    ctx.addMiniArrow(
      [0.185 * sx, 0, z],
      [0.305 * sx, 0, z * 0.3],
      ACT_GREEN,
      arrowW * 0.8,
      undefined,
      h % 2 === 1 ? 1 : 0
    )
  }
  ctx.addMiniLabel(
    `${spec.heads ?? 4}× Local Attention`,
    [0.06 * sx, 0.26 * sy, zSpan * 0.5],
    accent,
    0.8,
    localAttnSub.subcomponentKey
  )

  // Output Δr [N_atom, 3]
  ctx.addSlab(
    [0.36 * sx, 0, 0],
    [0.1 * sx, 0.56 * sy, 0.4 * sz],
    'point-cloud',
    '#10b981',
    0x10b981,
    0.96,
    {
      subcomponentKey: 'coordinate-update',
      label: 'Coordinate Update',
      topicId: 'edm-preconditioning',
      codeRefKey: 'coordinate-update',
      color: '#10b981',
    }
  )
  ctx.addMiniLabel(
    'Coordinate Update',
    [0.36 * sx, -0.3 * sy, 0.14 * sz],
    0x10b981,
    0.82,
    'coordinate-update'
  )

  // q_skip merge arrow into AdaLN + residual to Δr
  ctx.addMiniArrow(
    [-0.36 * sx, -0.34 * sy, 0],
    [-0.19 * sx, -0.28 * sy, 0],
    ACT_GREEN,
    arrowW * 0.9,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.36 * sx, -0.34 * sy, 0],
    [0.36 * sx, -0.3 * sy, 0],
    ACT_GREEN,
    arrowW,
    [[0, -0.44 * sy, 0]],
    2,
    0.42
  )
  ctx.addMiniLabel('Skip Connection', [0, -0.36 * sy, 0.14 * sz], ACT_GREEN, 0.8)

  // Exit stub
  ctx.addMiniArrow([0.415 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
}

export const atomDecPlugin: DetailBuilderPlugin = {
  kind: 'atom-dec',
  build(ctx, block, spec) {
    buildAtomDec(ctx, block, spec)
  },
}
