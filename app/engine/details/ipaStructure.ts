import * as THREE from 'three'
import type { DetailedBlockSpec, SubcomponentMeta, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, COND_SKY, WEIGHT_INDIGO } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildIpaStructure(
  ctx: DetailBuilderContext,
  block: TensorBlock3D,
  spec: DetailedBlockSpec
) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const zSpan = Math.max(sz * 0.64, 0.72)
  const headD = Math.max(0.052, sz * 0.075)
  const arrowW = THREE.MathUtils.clamp(sz * 0.038, 0.036, 0.062)

  // Entry stub for s [N_res, 384] + pair z [N_res, N_res, 128]
  ctx.addMiniArrow(
    [-0.5 * sx, 0.08 * sy, 0],
    [-0.43 * sx, 0.08 * sy, 0],
    ACT_GREEN,
    arrowW * 1.1,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.5 * sx, -0.22 * sy, 0],
    [-0.2 * sx, -0.22 * sy, 0],
    WEIGHT_INDIGO,
    arrowW * 0.9,
    undefined,
    1
  )

  // 1. Identity Rigid Frames T_i ∈ SE(3) + LayerNorm
  ctx.addBar([-0.38 * sx, 0.08 * sy, 0], [0.065 * sx, 0.44 * sy, 0.28 * sz], COND_SKY, 0.92, {
    subcomponentKey: 'layer-norm',
    label: 'Rigid Frames T_i & Norm',
    topicId: 'layernorm',
    codeRefKey: 'layer-norm',
    color: '#38bdf8',
  })
  ctx.addMiniLabel(
    'Frames T_i ∈ SE(3)',
    [-0.38 * sx, 0.36 * sy, 0.14 * sz],
    COND_SKY,
    0.78,
    'layer-norm'
  )

  // 2. 12-Head Invariant Point Attention (4 fanned slabs representing 12 heads: scalar + pair bias + 3D points)
  const heads = spec.heads ?? 12
  const ipaSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'attention-pair-bias',
    label: `${heads}× Invariant Point Attention`,
    topicId: 'attention-pair-bias',
    codeRefKey: 'attention-pair-bias',
    color: block.color,
  }
  const headCount = 4
  for (let h = 0; h < headCount; h++) {
    const z = (-0.5 + h / (headCount - 1)) * zSpan
    ctx.addSlab(
      [-0.14 * sx, 0.08 * sy, z],
      [0.2 * sx, 0.36 * sy, headD],
      'transformer',
      block.color,
      accent,
      0.96,
      ipaSub
    )
    // Frames + s -> IPA heads
    ctx.addMiniArrow(
      [-0.34 * sx, 0.08 * sy, z * 0.25],
      [-0.245 * sx, 0.08 * sy, z],
      ACT_GREEN,
      arrowW * 0.8,
      undefined,
      h % 2 === 0 ? 1 : 0
    )
    // Pair bias z -> IPA heads
    ctx.addMiniArrow(
      [-0.14 * sx, -0.22 * sy, z * 0.3],
      [-0.14 * sx, -0.11 * sy, z],
      WEIGHT_INDIGO,
      arrowW * 0.75,
      undefined,
      h === 1 || h === 2 ? 1 : 0
    )
    // IPA heads -> Transition MLP
    ctx.addMiniArrow(
      [-0.035 * sx, 0.08 * sy, z],
      [0.065 * sx, 0.08 * sy, z * 0.25],
      ACT_GREEN,
      arrowW * 0.8,
      undefined,
      h % 2 === 1 ? 1 : 0
    )
  }
  ctx.addMiniLabel(
    `${heads}× IPA (4 Q/K, 8 V pts)`,
    [-0.14 * sx, 0.34 * sy, zSpan * 0.5],
    accent,
    0.8,
    ipaSub.subcomponentKey
  )

  // 3. StructureModuleTransition MLP (384 → 384)
  ctx.addSlab(
    [0.12 * sx, 0.08 * sy, 0],
    [0.1 * sx, 0.42 * sy, 0.36 * sz],
    'sequence',
    '#8b5cf6',
    WEIGHT_INDIGO,
    0.94,
    {
      subcomponentKey: 'swiglu-ffn',
      label: 'Transition MLP (384)',
      topicId: 'swiglu',
      codeRefKey: 'swiglu-ffn',
      color: '#8b5cf6',
    }
  )
  ctx.addMiniLabel(
    'Transition MLP',
    [0.12 * sx, -0.22 * sy, 0.14 * sz],
    WEIGHT_INDIGO,
    0.76,
    'swiglu-ffn'
  )

  // 4. SE(3) BackboneUpdate (6-DoF quaternion + translation)
  ctx.addSlab(
    [0.27 * sx, 0.2 * sy, 0],
    [0.11 * sx, 0.26 * sy, 0.38 * sz],
    'point-cloud',
    '#f59e0b',
    0xf59e0b,
    0.96,
    {
      subcomponentKey: 'coordinate-update',
      label: 'SE(3) BackboneUpdate',
      topicId: 'edm-preconditioning',
      codeRefKey: 'coordinate-update',
      color: '#f59e0b',
    }
  )
  ctx.addMiniArrow(
    [0.175 * sx, 0.14 * sy, 0],
    [0.21 * sx, 0.2 * sy, 0],
    ACT_GREEN,
    arrowW * 0.9,
    undefined,
    1
  )
  ctx.addMiniLabel(
    'BackboneUpdate',
    [0.27 * sx, 0.38 * sy, 0.14 * sz],
    0xf59e0b,
    0.78,
    'coordinate-update'
  )

  // 5. AngleResnet (7 torsion angles ω, φ, ψ, χ₁–χ₄)
  ctx.addSlab(
    [0.27 * sx, -0.16 * sy, 0],
    [0.11 * sx, 0.24 * sy, 0.36 * sz],
    'sequence',
    '#10b981',
    0x10b981,
    0.96,
    {
      subcomponentKey: 'output-projection',
      label: 'AngleResnet (7 Torsions)',
      topicId: 'attention-output-gating',
      codeRefKey: 'output-projection',
      color: '#10b981',
    }
  )
  ctx.addMiniArrow(
    [0.175 * sx, 0.02 * sy, 0],
    [0.21 * sx, -0.14 * sy, 0],
    ACT_GREEN,
    arrowW * 0.9,
    undefined,
    1
  )
  ctx.addMiniLabel(
    'AngleResnet (7 χ)',
    [0.27 * sx, -0.35 * sy, 0.14 * sz],
    0x10b981,
    0.76,
    'output-projection'
  )

  // 6. Frame recycle feedback arc (BackboneUpdate -> Rigid Frames T_i) + 8× shared loop badge
  ctx.addMiniArrow(
    [0.27 * sx, 0.34 * sy, 0],
    [-0.38 * sx, 0.31 * sy, 0],
    0xf59e0b,
    arrowW * 0.85,
    [
      [0.14 * sx, 0.44 * sy, 0],
      [-0.22 * sx, 0.44 * sy, 0],
    ],
    2,
    0.45
  )
  ctx.addLoopBadge('8× shared IPA', [-0.04 * sx, 0.48 * sy, 0], 0.82)

  // Exit stubs -> atom14 / atom37 coordinates
  ctx.addMiniArrow(
    [0.33 * sx, 0.2 * sy, 0],
    [0.5 * sx, 0.08 * sy, 0],
    0xf59e0b,
    arrowW * 1.0,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [0.33 * sx, -0.16 * sy, 0],
    [0.5 * sx, -0.06 * sy, 0],
    0x10b981,
    arrowW * 0.95,
    undefined,
    1
  )
}

export const ipaStructurePlugin: DetailBuilderPlugin = {
  kind: 'ipa-structure',
  build(ctx, block, spec) {
    buildIpaStructure(ctx, block, spec)
  },
  getBaseSize(block) {
    const [sx, sy, sz] = block.size
    return [Math.max(sx, 5.6), Math.max(sy, 2.8), Math.max(sz, 2.0)]
  },
}
