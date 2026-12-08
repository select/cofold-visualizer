import * as THREE from 'three'
import type { MatrixStyle, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY, PARAM_AMBER } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildTokenFeatures(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Three parallel token feature inputs: restype [32], profile [32], deletion_mean [1]
  const inputs: Array<{
    key: string
    label: string
    y: number
    z: number
    h: number
    style: MatrixStyle
    color: string
    hex: number
  }> = [
    {
      key: 'restype',
      label: 'Residue Type [32]',
      y: 0.28 * sy,
      z: -0.14 * sz,
      h: 0.22 * sy,
      style: 'sequence',
      color: block.color,
      hex: accent,
    },
    {
      key: 'msa-profile',
      label: 'MSA Profile [32]',
      y: 0,
      z: 0,
      h: 0.22 * sy,
      style: 'heatmap',
      color: '#6366f1',
      hex: WEIGHT_INDIGO,
    },
    {
      key: 'deletion-mean',
      label: 'Deletion Mean [1]',
      y: -0.28 * sy,
      z: 0.14 * sz,
      h: 0.14 * sy,
      style: 'sequence',
      color: '#0ea5e9',
      hex: COND_SKY,
    },
  ]

  for (let i = 0; i < inputs.length; i++) {
    const inp = inputs[i]!
    ctx.addSlab(
      [-0.32 * sx, inp.y, inp.z],
      [0.16 * sx, inp.h, 0.28 * sz],
      inp.style,
      inp.color,
      inp.hex,
      0.96,
      {
        subcomponentKey: inp.key,
        label: inp.label,
        topicId: 'token-features',
        codeRefKey: 'token-features',
        color: inp.color,
      }
    )
    ctx.addMiniArrow(
      [-0.23 * sx, inp.y, inp.z],
      [-0.04 * sx, inp.y * 0.25, 0],
      ACT_GREEN,
      arrowW * 0.85,
      undefined,
      1
    )
    ctx.addMiniLabel(
      inp.label,
      [-0.32 * sx, inp.y + (i === 2 ? -0.16 : 0.18) * sy, inp.z + 0.16 * sz],
      inp.hex,
      0.78,
      inp.key
    )
  }

  // Concatenation bar
  ctx.addBar([0, 0, 0], [0.055 * sx, 0.62 * sy, 0.34 * sz], PARAM_AMBER, 0.92, {
    subcomponentKey: 'token-concat',
    label: 'Concatenate',
    topicId: 'token-features',
    codeRefKey: 'token-features',
    color: '#f59e0b',
  })
  ctx.addMiniLabel('Concatenate', [0, 0.38 * sy, 0.16 * sz], PARAM_AMBER, 0.82, 'token-concat')

  // Output f_token [N_token, 65]
  ctx.addMiniArrow([0.035 * sx, 0, 0], [0.17 * sx, 0, 0], ACT_GREEN, arrowW, undefined, 1)
  ctx.addSlab(
    [0.28 * sx, 0, 0],
    [0.2 * sx, 0.64 * sy, 0.42 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'token-features',
      label: 'Token Features [65]',
      topicId: 'token-features',
      codeRefKey: 'token-features',
      color: block.color,
    }
  )
  ctx.addMiniLabel(
    'Token Features [65]',
    [0.28 * sx, -0.38 * sy, 0.18 * sz],
    accent,
    0.84,
    'token-features'
  )

  // Exit stub
  ctx.addMiniArrow([0.39 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
}

export const tokenFeaturesPlugin: DetailBuilderPlugin = {
  kind: 'token-features',
  build(ctx, block) {
    buildTokenFeatures(ctx, block)
  },
}
