import * as THREE from 'three'
import type { DetailedBlockSpec, MatrixStyle, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY, PARAM_AMBER } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildMultiheadAttn(
  ctx: DetailBuilderContext,
  block: TensorBlock3D,
  spec: DetailedBlockSpec
) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const isAda = spec.normType === 'AdaLN'
  const normColor = isAda ? COND_SKY : 0x64748b
  const attnStyle: MatrixStyle = block.matrixStyle === 'local-window' ? 'local-window' : 'pair'
  const isLocal = block.matrixStyle === 'local-window'
  const arrowW = THREE.MathUtils.clamp(sz * 0.038, 0.036, 0.068)

  // Always use the spacious Left-to-Right layout (detail size is dynamically expanded on expansion)
  const headCount = Math.min(spec.heads ?? 4, 4)
  const zSpan = Math.max(sz * 0.64, 0.72)
  const headD = Math.max(0.065, sz * 0.095)

  // Entry stub (-0.5*sx -> LN)
  ctx.addMiniArrow([-0.5 * sx, 0, 0], [-0.435 * sx, 0, 0], ACT_GREEN, arrowW * 1.15, undefined, 1)

  // LN + γ, β parameter bars pointing into LN
  const normSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: isAda ? 'adaptive-layer-norm' : 'layer-norm',
    label: isAda ? 'Adaptive LayerNorm' : 'LayerNorm',
    topicId: isAda ? 'adaln' : 'layernorm',
    codeRefKey: isAda ? 'adaptive-layer-norm' : 'layer-norm',
    color: isAda ? '#38bdf8' : '#64748b',
  }
  ctx.addSlab(
    [-0.405 * sx, 0, 0],
    [0.055 * sx, 0.54 * sy, 0.34 * sz],
    'sequence',
    block.color,
    normColor,
    0.96,
    normSub
  )
  ctx.addBar(
    [-0.44 * sx, 0.32 * sy, -0.1 * sz],
    [0.018 * sx, 0.24 * sy, 0.06 * sz],
    PARAM_AMBER,
    0.92,
    normSub
  )
  ctx.addBar(
    [-0.44 * sx, -0.32 * sy, 0.1 * sz],
    [0.018 * sx, 0.24 * sy, 0.06 * sz],
    COND_SKY,
    0.92,
    normSub
  )
  ctx.addMiniArrow(
    [-0.43 * sx, 0.28 * sy, -0.08 * sz],
    [-0.405 * sx, 0.22 * sy, -0.02 * sz],
    WEIGHT_INDIGO,
    arrowW * 0.75,
    undefined,
    0
  )
  ctx.addMiniArrow(
    [-0.43 * sx, -0.28 * sy, 0.08 * sz],
    [-0.405 * sx, -0.22 * sy, 0.02 * sz],
    COND_SKY,
    arrowW * 0.75,
    undefined,
    0
  )
  ctx.addMiniLabel(
    isAda ? 'Adaptive LayerNorm' : 'LayerNorm',
    [-0.41 * sx, 0.34 * sy, 0.14 * sz],
    normColor,
    0.86,
    normSub.subcomponentKey
  )

  // Fanned parallel heads: Q/K/V Weights -> Q/K/V Vectors -> Attn Scores -> Softmax -> V Out
  const qkvY: [number, number, number] = [0.24 * sy, 0, -0.24 * sy]
  const qkvWeightSubs: Omit<SubcomponentMeta, 'blockId'>[] = [
    {
      subcomponentKey: 'query-weights',
      label: 'Query Weights',
      topicId: 'qkv-projections',
      codeRefKey: 'query-weights',
      color: '#818cf8',
    },
    {
      subcomponentKey: 'key-weights',
      label: 'Key Weights',
      topicId: 'qkv-projections',
      codeRefKey: 'key-weights',
      color: '#818cf8',
    },
    {
      subcomponentKey: 'value-weights',
      label: 'Value Weights',
      topicId: 'qkv-projections',
      codeRefKey: 'value-weights',
      color: '#818cf8',
    },
  ]
  const qkvVecSubs: Omit<SubcomponentMeta, 'blockId'>[] = [
    {
      subcomponentKey: 'query',
      label: 'Query',
      topicId: 'qkv-projections',
      codeRefKey: 'query',
      color: block.color,
    },
    {
      subcomponentKey: 'key',
      label: 'Key',
      topicId: 'qkv-projections',
      codeRefKey: 'key',
      color: block.color,
    },
    {
      subcomponentKey: 'value',
      label: 'Value',
      topicId: 'qkv-projections',
      codeRefKey: 'value',
      color: block.color,
    },
  ]
  const attnSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: isLocal ? 'local-attention' : 'attention-pair-bias',
    label: isLocal ? 'Local Attention' : 'Attention + Pair Bias',
    topicId: isLocal ? 'local-atom-attention' : 'attention-pair-bias',
    codeRefKey: isLocal ? 'local-attention' : 'attention-pair-bias',
    color: '#818cf8',
  }
  const softmaxSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'softmax',
    label: 'Softmax',
    topicId: 'scaled-dot-product-attention',
    codeRefKey: 'softmax',
    color: '#f59e0b',
  }
  const valueOutSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'value-output',
    label: 'Value Output',
    topicId: 'scaled-dot-product-attention',
    codeRefKey: 'value-output',
    color: block.color,
  }
  for (let h = 0; h < headCount; h++) {
    const z = (-0.5 + h / (headCount - 1)) * zSpan

    for (let r = 0; r < 3; r++) {
      const y = qkvY[r]!
      // Q/K/V Weight matrix (C × d_head)
      ctx.addSlab(
        [-0.29 * sx, y, z],
        [0.065 * sx, 0.15 * sy, headD],
        'transformer',
        '#6366f1',
        WEIGHT_INDIGO,
        0.96,
        qkvWeightSubs[r]
      )
      // Q/K/V Vector (N × d_head)
      ctx.addSlab(
        [-0.175 * sx, y, z],
        [0.05 * sx, 0.15 * sy, headD],
        'sequence',
        block.color,
        accent,
        0.96,
        qkvVecSubs[r]
      )
      // Indigo weight-to-vector arrow
      ctx.addMiniArrow(
        [-0.255 * sx, y, z],
        [-0.205 * sx, y, z],
        WEIGHT_INDIGO,
        arrowW * 0.75,
        undefined,
        0
      )
      // Green activation from LN -> Q/K/V Vectors
      ctx.addMiniArrow(
        [-0.375 * sx, y * 0.45, z * 0.3],
        [-0.205 * sx, y, z],
        ACT_GREEN,
        arrowW * 0.7,
        [[-0.29 * sx, y * 0.85, z * 0.7]],
        h === 1 && r === 1 ? 1 : 0
      )
    }

    // Attn Scores (QK^T + b_ij) — true square N×N matrix
    ctx.addSlab(
      [-0.055 * sx, 0.1 * sy, z],
      [0.075 * sx, 0.34 * sy, headD],
      attnStyle,
      '#6366f1',
      WEIGHT_INDIGO,
      0.96,
      attnSub
    )
    // Q & K -> Attn Scores
    ctx.addMiniArrow(
      [-0.148 * sx, qkvY[0], z],
      [-0.095 * sx, 0.16 * sy, z],
      ACT_GREEN,
      arrowW * 0.75,
      undefined,
      h === 0 ? 1 : 0
    )
    ctx.addMiniArrow(
      [-0.148 * sx, qkvY[1], z],
      [-0.095 * sx, 0.06 * sy, z],
      ACT_GREEN,
      arrowW * 0.75,
      undefined,
      0
    )

    // Pair Bias (b_ij) -> Attn Scores (indigo)
    ctx.addMiniArrow(
      [-0.055 * sx, -0.26 * sy, z * 0.4],
      [-0.055 * sx, -0.08 * sy, z],
      WEIGHT_INDIGO,
      arrowW * 0.75,
      undefined,
      h === 1 ? 1 : 0
    )

    // Explicit Softmax slab
    ctx.addSlab(
      [0.055 * sx, 0.1 * sy, z],
      [0.06 * sx, 0.3 * sy, headD],
      'heatmap',
      '#f59e0b',
      PARAM_AMBER,
      0.96,
      softmaxSub
    )
    ctx.addMiniArrow(
      [-0.015 * sx, 0.1 * sy, z],
      [0.022 * sx, 0.1 * sy, z],
      ACT_GREEN,
      arrowW * 0.8,
      undefined,
      h === 1 ? 1 : 0
    )

    // V Out
    ctx.addSlab(
      [0.155 * sx, 0, z],
      [0.055 * sx, 0.34 * sy, headD],
      'sequence',
      block.color,
      accent,
      0.96,
      valueOutSub
    )
    // Two clean arrows into V Out: Softmax -> V Out, and V Vectors -> V Out
    ctx.addMiniArrow(
      [0.088 * sx, 0.08 * sy, z],
      [0.125 * sx, 0.04 * sy, z],
      ACT_GREEN,
      arrowW * 0.8,
      undefined,
      h === 0 ? 1 : 0
    )
    ctx.addMiniArrow(
      [-0.148 * sx, qkvY[2], z],
      [0.125 * sx, -0.06 * sy, z],
      ACT_GREEN,
      arrowW * 0.72,
      [[0.0, -0.22 * sy, z]],
      h === 2 ? 1 : 0
    )

    // V Out -> Proj Weights
    ctx.addMiniArrow(
      [0.185 * sx, 0, z],
      [0.22 * sx, 0, z * 0.35],
      ACT_GREEN,
      arrowW * 0.75,
      undefined,
      0
    )
  }

  // Dedicated Pair Bias (b_ij) slab
  const pairBiasSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: 'pair-bias',
    label: 'Pair Bias',
    topicId: 'attention-pair-bias',
    codeRefKey: 'pair-bias',
    color: '#818cf8',
  }
  ctx.addSlab(
    [-0.055 * sx, -0.34 * sy, 0],
    [0.075 * sx, 0.18 * sy, 0.38 * sz],
    'pair',
    '#818cf8',
    WEIGHT_INDIGO,
    0.96,
    pairBiasSub
  )

  const qkvNames = ['Query', 'Key', 'Value'] as const
  const qkvWeightNames = ['Query Weights', 'Key Weights', 'Value Weights'] as const
  const frontZ = zSpan * 0.5 + headD * 0.65
  for (let r = 0; r < 3; r++) {
    const y = qkvY[r]!
    ctx.addMiniLabel(
      qkvWeightNames[r]!,
      [-0.29 * sx, y, frontZ],
      WEIGHT_INDIGO,
      0.68,
      qkvWeightSubs[r]!.subcomponentKey
    )
    ctx.addMiniLabel(
      qkvNames[r]!,
      [-0.175 * sx, y, frontZ],
      accent,
      0.68,
      qkvVecSubs[r]!.subcomponentKey
    )
  }
  ctx.addMiniLabel(
    isLocal ? 'Local Attention' : 'Attention + Pair Bias',
    [-0.055 * sx, 0.28 * sy, zSpan * 0.5],
    WEIGHT_INDIGO,
    0.76,
    attnSub.subcomponentKey
  )
  ctx.addMiniLabel(
    'Pair Bias',
    [-0.055 * sx, -0.32 * sy, 0.2 * sz],
    WEIGHT_INDIGO,
    0.76,
    pairBiasSub.subcomponentKey
  )
  ctx.addMiniLabel(
    'Softmax',
    [0.055 * sx, 0.26 * sy, zSpan * 0.5],
    PARAM_AMBER,
    0.76,
    softmaxSub.subcomponentKey
  )
  ctx.addMiniLabel(
    'Value Output',
    [0.155 * sx, -0.26 * sy, zSpan * 0.5],
    accent,
    0.76,
    valueOutSub.subcomponentKey
  )

  // Proj Weights (C×C) -> Attn Out
  ctx.addSlab(
    [0.24 * sx, 0, 0],
    [0.05 * sx, 0.48 * sy, 0.32 * sz],
    'transformer',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'output-projection',
      label: 'Output Projection',
      topicId: 'attention-output-gating',
      codeRefKey: 'output-projection',
      color: '#818cf8',
    }
  )
  ctx.addSlab(
    [0.31 * sx, 0, 0],
    [0.045 * sx, 0.48 * sy, 0.32 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'attention-output',
      label: 'Attention Output',
      topicId: 'attention-output-gating',
      codeRefKey: 'attention-output',
      color: block.color,
    }
  )
  ctx.addMiniArrow(
    [0.268 * sx, 0, 0],
    [0.286 * sx, 0, 0],
    WEIGHT_INDIGO,
    arrowW * 0.9,
    undefined,
    1
  )
  ctx.addMiniLabel(
    'Output Projection',
    [0.24 * sx, 0.3 * sy, 0.16 * sz],
    WEIGHT_INDIGO,
    0.8,
    'output-projection'
  )
  ctx.addMiniLabel(
    'Attention Output',
    [0.31 * sx, -0.3 * sy, 0.16 * sz],
    accent,
    0.8,
    'attention-output'
  )

  // Residual Skip 1: Entry -> Attn Out
  ctx.addMiniArrow(
    [-0.44 * sx, 0.32 * sy, 0],
    [0.31 * sx, 0.28 * sy, 0],
    ACT_GREEN,
    arrowW,
    [[-0.06 * sx, 0.56 * sy, 0]],
    2,
    0.38
  )

  // SwiGLU Transition: LN -> 4× W_gate/W_up (4C) -> SiLU ⊙ -> W_down (C)
  ctx.addMiniArrow([0.335 * sx, 0, 0], [0.355 * sx, 0, 0], ACT_GREEN, arrowW * 0.85, undefined, 0)
  ctx.addSlab(
    [0.368 * sx, 0, 0],
    [0.025 * sx, 0.42 * sy, 0.3 * sz],
    'sequence',
    block.color,
    normColor,
    0.96,
    {
      subcomponentKey: 'pre-ffn-norm',
      label: isAda ? 'Pre-FFN AdaLN' : 'Pre-FFN LayerNorm',
      topicId: isAda ? 'adaln' : 'layernorm',
      codeRefKey: isAda ? 'adaptive-layer-norm' : 'layer-norm',
      color: isAda ? '#38bdf8' : '#64748b',
    }
  )
  ctx.addMiniArrow([0.382 * sx, 0, 0], [0.398 * sx, 0, 0], ACT_GREEN, arrowW * 0.85, undefined, 0)
  // 4× wider W_gate / W_up (4C)
  const ffnSub: Omit<SubcomponentMeta, 'blockId'> = {
    subcomponentKey: isAda ? 'conditioned-transition' : 'swiglu-ffn',
    label: 'SwiGLU Feed-Forward',
    topicId: isAda ? 'adaln-zero' : 'swiglu',
    codeRefKey: isAda ? 'conditioned-transition' : 'swiglu-ffn',
    color: block.color,
  }
  ctx.addSlab(
    [0.42 * sx, 0, 0],
    [0.042 * sx, 0.68 * sy, 0.82 * sz],
    'transformer',
    block.color,
    accent,
    0.96,
    ffnSub
  )
  ctx.addBar([0.452 * sx, 0, 0], [0.018 * sx, 0.58 * sy, 0.52 * sz], PARAM_AMBER, 0.92, ffnSub)
  ctx.addMiniArrow([0.442 * sx, 0, 0], [0.468 * sx, 0, 0], ACT_GREEN, arrowW * 0.85, undefined, 0)
  ctx.addSlab(
    [0.48 * sx, 0, 0],
    [0.026 * sx, 0.42 * sy, 0.3 * sz],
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
  // Residual Skip 2: Attn Out -> W_down
  ctx.addMiniArrow(
    [0.31 * sx, 0.28 * sy, 0],
    [0.48 * sx, 0.25 * sy, 0],
    ACT_GREEN,
    arrowW * 0.9,
    [[0.4 * sx, 0.5 * sy, 0]],
    1,
    0.42
  )
  // Exit stub
  ctx.addMiniArrow([0.494 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)

  ctx.addMiniLabel(
    'SwiGLU Feed-Forward',
    [0.42 * sx, 0.34 * sy, 0.18 * sz],
    accent,
    0.82,
    ffnSub.subcomponentKey
  )
  ctx.addMiniLabel(
    'Down Projection',
    [0.48 * sx, -0.3 * sy, 0.14 * sz],
    accent,
    0.78,
    'down-projection'
  )
}

export const multiheadAttnPlugin: DetailBuilderPlugin = {
  kind: 'multihead-attn',
  build(ctx, block, spec) {
    buildMultiheadAttn(ctx, block, spec)
  },
  getBaseSize(block) {
    const [sx, sy, sz] = block.size
    return [Math.max(sx, sy * 2.4, 6.2), Math.max(sy, 2.2), Math.max(sz, 1.8)]
  },
}
