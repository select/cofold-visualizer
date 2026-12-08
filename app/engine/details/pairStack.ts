import * as THREE from 'three'
import type { DetailedBlockSpec, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildPairStack(ctx: DetailBuilderContext, block: TensorBlock3D, spec: DetailedBlockSpec) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const triColor = 0xa855f7
  const zSpan = Math.max(sz * 0.66, 0.62)
  const headD = Math.max(0.055, sz * 0.08)
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.068)

  // Entry stub (-0.5*sx -> TriMul Out)
  ctx.addMiniArrow(
    [-0.5 * sx, 0, 0],
    [-0.43 * sx, 0.15 * sy, -0.1 * sz],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.5 * sx, 0, 0],
    [-0.43 * sx, -0.15 * sy, 0.1 * sz],
    ACT_GREEN,
    arrowW,
    undefined,
    0
  )

  // 1. TriMul Out: 2 symmetric gated projection slabs (a_ik, b_jk) -> explicit ⊙ Out bar
  const triMulOutSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'tri-mul-outgoing',
    label: 'Triangle Multiplication Outgoing',
    topicId: 'triangle-multiplication',
    codeRefKey: 'tri-mul-outgoing',
    color: '#a855f7',
  }
  ctx.addSlab(
    [-0.38 * sx, 0.17 * sy, -0.12 * sz],
    [0.085 * sx, 0.26 * sy, 0.24 * sz],
    'pair',
    block.color,
    triColor,
    0.96,
    triMulOutSub
  )
  ctx.addSlab(
    [-0.38 * sx, -0.17 * sy, 0.12 * sz],
    [0.085 * sx, 0.26 * sy, 0.24 * sz],
    'pair',
    block.color,
    triColor,
    0.96,
    triMulOutSub
  )
  ctx.addBar([-0.28 * sx, 0, 0], [0.032 * sx, 0.48 * sy, 0.16 * sz], triColor, 0.92, triMulOutSub)
  ctx.addMiniArrow(
    [-0.335 * sx, 0.16 * sy, -0.1 * sz],
    [-0.295 * sx, 0.06 * sy, 0],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.335 * sx, -0.16 * sy, 0.1 * sz],
    [-0.295 * sx, -0.06 * sy, 0],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    1
  )
  ctx.addMiniLabel(
    'Triangle Multiplication Outgoing',
    [-0.35 * sx, 0.28 * sy, 0.14 * sz],
    triColor,
    0.8,
    triMulOutSub.subcomponentKey
  )

  // 2. TriMul In: structurally symmetric 2 gated slabs (a_ki, b_kj) -> explicit ⊙ In bar
  ctx.addMiniArrow(
    [-0.262 * sx, 0, 0],
    [-0.21 * sx, 0.15 * sy, -0.1 * sz],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.262 * sx, 0, 0],
    [-0.21 * sx, -0.15 * sy, 0.1 * sz],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    0
  )
  const triMulInSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'tri-mul-incoming',
    label: 'Triangle Multiplication Incoming',
    topicId: 'triangle-multiplication',
    codeRefKey: 'tri-mul-incoming',
    color: block.color,
  }
  ctx.addSlab(
    [-0.165 * sx, 0.17 * sy, -0.12 * sz],
    [0.085 * sx, 0.26 * sy, 0.24 * sz],
    'pair',
    block.color,
    accent,
    0.96,
    triMulInSub
  )
  ctx.addSlab(
    [-0.165 * sx, -0.17 * sy, 0.12 * sz],
    [0.085 * sx, 0.26 * sy, 0.24 * sz],
    'pair',
    block.color,
    accent,
    0.96,
    triMulInSub
  )
  ctx.addBar([-0.065 * sx, 0, 0], [0.032 * sx, 0.48 * sy, 0.16 * sz], accent, 0.92, triMulInSub)
  ctx.addMiniArrow(
    [-0.12 * sx, 0.16 * sy, -0.1 * sz],
    [-0.08 * sx, 0.06 * sy, 0],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.12 * sx, -0.16 * sy, 0.1 * sz],
    [-0.08 * sx, -0.06 * sy, 0],
    ACT_GREEN,
    arrowW * 0.85,
    undefined,
    1
  )
  ctx.addMiniLabel(
    'Triangle Multiplication Incoming',
    [-0.14 * sx, -0.28 * sy, 0.14 * sz],
    accent,
    0.8,
    triMulInSub.subcomponentKey
  )

  // 3. Separated 4× TriAttn Start (row) -> 4× TriAttn End (col)
  const heads = 4
  const triAttnStartSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'tri-attn-starting',
    label: `${spec.heads ?? 4}× Triangle Attention Starting`,
    topicId: 'triangle-attention',
    codeRefKey: 'tri-attn-starting',
    color: '#818cf8',
  }
  const triAttnEndSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'tri-attn-ending',
    label: `${spec.heads ?? 4}× Triangle Attention Ending`,
    topicId: 'triangle-attention',
    codeRefKey: 'tri-attn-ending',
    color: '#8b5cf6',
  }
  for (let h = 0; h < heads; h++) {
    const z = (-0.5 + h / (heads - 1)) * zSpan

    // TriAttn Start (row)
    ctx.addSlab(
      [0.07 * sx, 0, z],
      [0.095 * sx, 0.44 * sy, headD],
      'pair',
      '#6366f1',
      WEIGHT_INDIGO,
      0.96,
      triAttnStartSub
    )
    ctx.addMiniArrow(
      [-0.048 * sx, 0, z * 0.25],
      [0.02 * sx, 0, z],
      ACT_GREEN,
      arrowW * 0.75,
      undefined,
      h % 2 === 0 ? 1 : 0
    )

    // TriAttn End (col)
    ctx.addSlab(
      [0.215 * sx, 0, z],
      [0.095 * sx, 0.44 * sy, headD],
      'pair',
      '#8b5cf6',
      WEIGHT_INDIGO,
      0.96,
      triAttnEndSub
    )
    ctx.addMiniArrow(
      [0.12 * sx, 0, z],
      [0.165 * sx, 0, z],
      ACT_GREEN,
      arrowW * 0.75,
      undefined,
      h % 2 === 1 ? 1 : 0
    )

    // TriAttn End -> SwiGLU
    ctx.addMiniArrow(
      [0.265 * sx, 0, z],
      [0.305 * sx, 0, z * 0.3],
      ACT_GREEN,
      arrowW * 0.75,
      undefined,
      0
    )
  }
  ctx.addMiniLabel(
    `${spec.heads ?? 4}× Triangle Attention Starting`,
    [0.07 * sx, 0.28 * sy, zSpan * 0.5],
    WEIGHT_INDIGO,
    0.78,
    triAttnStartSub.subcomponentKey
  )
  ctx.addMiniLabel(
    `${spec.heads ?? 4}× Triangle Attention Ending`,
    [0.215 * sx, -0.28 * sy, zSpan * 0.5],
    WEIGHT_INDIGO,
    0.78,
    triAttnEndSub.subcomponentKey
  )

  // 4. SwiGLU (4×: 128 -> 512 -> 128)
  ctx.addSlab(
    [0.348 * sx, 0, 0],
    [0.078 * sx, 0.68 * sy, 0.78 * sz],
    'transformer',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'swiglu-ffn',
      label: 'SwiGLU Feed-Forward',
      topicId: 'swiglu',
      codeRefKey: 'swiglu-ffn',
      color: block.color,
    }
  )
  ctx.addSlab(
    [0.456 * sx, 0, 0],
    [0.052 * sx, 0.46 * sy, 0.34 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'down-projection',
      label: 'Down Projection',
      topicId: 'swiglu',
      codeRefKey: 'down-projection',
      color: block.color,
    }
  )
  ctx.addMiniArrow([0.39 * sx, 0, 0], [0.428 * sx, 0, 0], ACT_GREEN, arrowW * 0.9, undefined, 0)
  // Exit stub (+0.5*sx)
  ctx.addMiniArrow([0.484 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
  ctx.addMiniLabel(
    'SwiGLU Feed-Forward',
    [0.38 * sx, 0.3 * sy, 0.15 * sz],
    accent,
    0.8,
    'swiglu-ffn'
  )
}

export const pairStackPlugin: DetailBuilderPlugin = {
  kind: 'pair-stack',
  build(ctx, block, spec) {
    buildPairStack(ctx, block, spec)
  },
}
