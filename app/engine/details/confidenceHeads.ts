import * as THREE from 'three'
import type { MatrixStyle, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildConfidenceHeads(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const arrowW = THREE.MathUtils.clamp(sz * 0.038, 0.036, 0.062)
  const heads: Array<{
    key: string
    topicId: string
    codeRefKey: string
    label: string
    color: string
    hex: number
    style: MatrixStyle
    is2D: boolean
  }> = [
    {
      key: 'plddt-head',
      topicId: 'plddt',
      codeRefKey: 'plddt-head',
      label: 'Local Confidence',
      color: '#22c55e',
      hex: 0x22c55e,
      style: 'sequence',
      is2D: false,
    },
    {
      key: 'pae-head',
      topicId: 'pae',
      codeRefKey: 'pae-head',
      label: 'Predicted Aligned Error',
      color: '#10b981',
      hex: 0x10b981,
      style: 'pair',
      is2D: true,
    },
    {
      key: 'pde-head',
      topicId: 'pde',
      codeRefKey: 'pde-head',
      label: 'Predicted Distance Error',
      color: '#14b8a6',
      hex: 0x14b8a6,
      style: 'heatmap',
      is2D: true,
    },
    {
      key: 'distogram-head',
      topicId: 'distogram',
      codeRefKey: 'distogram-head',
      label: 'Distogram',
      color: '#06b6d4',
      hex: 0x06b6d4,
      style: 'pair',
      is2D: true,
    },
    {
      key: 'exp-resolved-head',
      topicId: 'exp-resolved',
      codeRefKey: 'exp-resolved-head',
      label: 'Experimentally Resolved',
      color: '#3b82f6',
      hex: 0x3b82f6,
      style: 'sequence',
      is2D: false,
    },
  ]

  const zSpan = Math.max(sz * 0.82, 0.96)
  const xOffsets = [-0.22 * sx, -0.13 * sx, -0.04 * sx, 0.05 * sx, 0.14 * sx]
  const labelYOffsets = [0.32 * sy, -0.28 * sy, 0.28 * sy, -0.34 * sy, 0.2 * sy]
  heads.forEach((h, i) => {
    const z = (-0.5 + i / (heads.length - 1)) * zSpan
    const x = xOffsets[i]!
    // 1D per-atom heads: narrow vertical strips; 2D pairwise heads: square 2D matrices
    const slabW = h.is2D ? 0.24 * sx : 0.08 * sx
    const slabH = h.is2D ? 0.32 * sy : 0.56 * sy
    const slabD = Math.max(0.055, sz * 0.08)

    ctx.addSlab([x, 0, z], [slabW, slabH, slabD], h.style, h.color, h.hex, 0.96, {
      subcomponentKey: h.key,
      label: h.label,
      topicId: h.topicId,
      codeRefKey: h.codeRefKey,
      color: h.color,
    })

    // Entry stub fanning out to all 5 heads
    ctx.addMiniArrow(
      [-0.5 * sx, 0, 0],
      [x - slabW * 0.52, 0, z],
      ACT_GREEN,
      arrowW * 0.8,
      [[-0.36 * sx, 0, z * 0.5]],
      i % 2 === 0 ? 1 : 0
    )

    // Converging arrows into pTM / ipTM ranker
    ctx.addMiniArrow(
      [x + slabW * 0.52, 0, z],
      [0.31 * sx, 0, 0],
      h.hex,
      arrowW * 0.85,
      [[0.22 * sx, 0, z * 0.35]],
      1,
      0.48
    )

    // Label ALL 5 heads cleanly, fanned diagonally with distinct Y offsets so zero labels overlap
    const labelY = labelYOffsets[i]!
    ctx.addMiniLabel(h.label, [x, labelY, z], h.hex, 0.76, h.key)
  })

  // Converging pTM / ipTM ranking node + Exit stub
  ctx.addBar([0.35 * sx, 0, 0], [0.09 * sx, 0.54 * sy, 0.32 * sz], 0x16a34a, 0.92, {
    subcomponentKey: 'ptm-iptm',
    label: 'Template Modeling Score',
    topicId: 'ptm-iptm',
    codeRefKey: 'ptm-iptm',
    color: '#16a34a',
  })
  ctx.addMiniLabel(
    'Template Modeling Score',
    [0.35 * sx, 0.32 * sy, 0.16 * sz],
    0x16a34a,
    0.82,
    'ptm-iptm'
  )
  ctx.addMiniArrow([0.4 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
}

export const confidenceHeadsPlugin: DetailBuilderPlugin = {
  kind: 'confidence-heads',
  build(ctx, block) {
    buildConfidenceHeads(ctx, block)
  },
}
