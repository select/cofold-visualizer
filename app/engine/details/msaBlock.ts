import * as THREE from 'three'
import type { DetailedBlockSpec, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, TEAL_OPM } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildMsaBlock(ctx: DetailBuilderContext, block: TensorBlock3D, spec: DetailedBlockSpec) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const zSpan = Math.max(sz * 0.64, 0.6)
  const headD = Math.max(0.055, sz * 0.085)
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // 1. OPM (c=32) receives m_in via smooth curve and updates Pair Stack (z += OPM(m))
  ctx.addBar([-0.33 * sx, -0.02 * sy, 0], [0.065 * sx, 0.3 * sy, 0.24 * sz], TEAL_OPM, 0.92, {
    subcomponentKey: 'outer-product-mean',
    label: 'Outer Product Mean',
    topicId: 'outer-product-mean',
    codeRefKey: 'outer-product-mean',
    color: '#14b8a6',
  })
  ctx.addMiniArrow(
    [-0.5 * sx, 0.2 * sy, 0],
    [-0.33 * sx, 0.14 * sy, 0],
    ACT_GREEN,
    arrowW * 0.9,
    [
      [-0.41 * sx, 0.2 * sy, 0],
      [-0.36 * sx, 0.18 * sy, 0],
    ],
    1
  )
  ctx.addMiniArrow(
    [-0.33 * sx, -0.18 * sy, 0],
    [-0.14 * sx, -0.26 * sy, 0],
    TEAL_OPM,
    arrowW,
    [[-0.28 * sx, -0.26 * sy, 0]],
    2,
    0.45
  )
  ctx.addMiniLabel(
    'Outer Product Mean',
    [-0.33 * sx, -0.28 * sy, 0.15 * sz],
    TEAL_OPM,
    0.8,
    'outer-product-mean'
  )

  // 2. Pair Stack (z): TriMul + TriAttn at bottom
  ctx.addSlab(
    [0.05 * sx, -0.26 * sy, 0],
    [0.38 * sx, 0.26 * sy, 0.46 * sz],
    'pair',
    '#8b5cf6',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'pair-stack',
      label: 'Pair Stack',
      topicId: 'pair-stack',
      codeRefKey: 'pair-stack',
      color: '#8b5cf6',
    }
  )
  ctx.addMiniLabel(
    'Pair Stack',
    [0.05 * sx, -0.36 * sy, 0.15 * sz],
    WEIGHT_INDIGO,
    0.82,
    'pair-stack'
  )
  // Pair Stack exit stub -> Pair track
  ctx.addMiniArrow(
    [0.245 * sx, -0.26 * sy, 0],
    [0.5 * sx, -0.26 * sy, 0],
    ACT_GREEN,
    arrowW * 1.1,
    undefined,
    1
  )

  // 3. 8× PWA receives m_in (green) + pair-bias from Pair Stack z (indigo)
  const cols = 4
  const pwaSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'msa-pair-weighted-avg',
    label: `${spec.heads ?? 8}× Pair-Weighted Averaging`,
    topicId: 'msa-pair-weighted-avg',
    codeRefKey: 'msa-pair-weighted-avg',
    color: block.color,
  }
  for (let i = 0; i < cols; i++) {
    const z = (-0.5 + i / (cols - 1)) * zSpan
    ctx.addSlab(
      [0.02 * sx, 0.2 * sy, z],
      [0.22 * sx, 0.3 * sy, headD],
      'msa',
      block.color,
      accent,
      0.96,
      pwaSub
    )
    // m_in -> PWA (smooth tangential fan-out from entry)
    ctx.addMiniArrow(
      [-0.5 * sx, 0.2 * sy, 0],
      [-0.095 * sx, 0.2 * sy, z],
      ACT_GREEN,
      arrowW * 0.85,
      [
        [-0.38 * sx, 0.2 * sy, 0],
        [-0.24 * sx, 0.21 * sy, z * 0.45],
      ],
      i === 1 ? 1 : 0
    )
    // Pair Stack (z) -> PWA (indigo pair-bias!)
    ctx.addMiniArrow(
      [0.02 * sx, -0.12 * sy, z * 0.35],
      [0.02 * sx, 0.04 * sy, z],
      WEIGHT_INDIGO,
      arrowW * 0.8,
      undefined,
      i === 0 || i === 3 ? 1 : 0
    )
    // PWA -> MSA SwiGLU
    ctx.addMiniArrow(
      [0.135 * sx, 0.2 * sy, z],
      [0.255 * sx, 0.2 * sy, z * 0.3],
      ACT_GREEN,
      arrowW * 0.8,
      undefined,
      i === 2 ? 1 : 0
    )
  }
  ctx.addMiniLabel(
    `${spec.heads ?? 8}× Pair-Weighted Averaging`,
    [0.02 * sx, 0.34 * sy, zSpan * 0.5],
    accent,
    0.8,
    pwaSub.subcomponentKey
  )

  // 4. MSA SwiGLU -> Exit stub
  ctx.addSlab(
    [0.33 * sx, 0.2 * sy, 0],
    [0.14 * sx, 0.36 * sy, 0.4 * sz],
    'transformer',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'msa-swiglu',
      label: 'MSA SwiGLU Feed-Forward',
      topicId: 'swiglu',
      codeRefKey: 'msa-swiglu',
      color: block.color,
    }
  )
  ctx.addMiniLabel(
    'MSA SwiGLU Feed-Forward',
    [0.33 * sx, 0.34 * sy, 0.15 * sz],
    accent,
    0.8,
    'msa-swiglu'
  )
  ctx.addMiniArrow(
    [0.405 * sx, 0.2 * sy, 0],
    [0.5 * sx, 0.2 * sy, 0],
    ACT_GREEN,
    arrowW * 1.1,
    undefined,
    1
  )
}

export const msaBlockPlugin: DetailBuilderPlugin = {
  kind: 'msa-block',
  build(ctx, block, spec) {
    buildMsaBlock(ctx, block, spec)
  },
  getSlicePortY(baseH) {
    return 0.2 * baseH
  },
}
