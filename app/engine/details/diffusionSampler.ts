import * as THREE from 'three'
import type { TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY, PARAM_AMBER } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildDiffusionSampler(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // Entry stub (from Atom Attention Decoder Δr)
  ctx.addMiniArrow([-0.5 * sx, 0, 0], [-0.41 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)

  // 1. EDM Noise Schedule (σ: 160 -> 4e-4)
  ctx.addSlab(
    [-0.33 * sx, 0, 0],
    [0.12 * sx, 0.46 * sy, 0.34 * sz],
    'heatmap',
    '#ec4899',
    PARAM_AMBER,
    0.96,
    {
      subcomponentKey: 'edm-schedule',
      label: 'EDM Schedule (200×)',
      topicId: 'edm-diffusion',
      codeRefKey: 'edm-schedule',
      color: '#ec4899',
    }
  )
  ctx.addMiniLabel(
    'EDM Schedule (200×)',
    [-0.33 * sx, -0.3 * sy, 0.16 * sz],
    PARAM_AMBER,
    0.8,
    'edm-schedule'
  )

  // 2. Centre Random Augmentation + Noisy Coords x_hat
  ctx.addSlab(
    [-0.12 * sx, 0, 0],
    [0.16 * sx, 0.52 * sy, 0.4 * sz],
    'point-cloud',
    '#0ea5e9',
    COND_SKY,
    0.96,
    {
      subcomponentKey: 'random-augment',
      label: 'Random Augment',
      topicId: 'centre-random-augmentation',
      codeRefKey: 'random-augment',
      color: '#0ea5e9',
    }
  )
  ctx.addMiniLabel(
    'Random Augment',
    [-0.12 * sx, 0.34 * sy, 0.16 * sz],
    COND_SKY,
    0.8,
    'random-augment'
  )

  ctx.addMiniArrow([-0.26 * sx, 0, 0], [-0.21 * sx, 0, 0], ACT_GREEN, arrowW * 0.9, undefined, 1)

  // 3. Score + Euler Step Update
  ctx.addBar([0.08 * sx, 0, 0], [0.06 * sx, 0.54 * sy, 0.3 * sz], WEIGHT_INDIGO, 0.92, {
    subcomponentKey: 'euler-step',
    label: 'Euler Step (x̂ − x_den)/t',
    topicId: 'edm-diffusion',
    codeRefKey: 'euler-step',
    color: '#818cf8',
  })
  ctx.addMiniLabel(
    'Euler Step (x̂ − x_den)/t',
    [0.08 * sx, 0.42 * sy, 0.16 * sz],
    WEIGHT_INDIGO,
    0.8,
    'euler-step'
  )
  ctx.addMiniArrow([-0.03 * sx, 0, 0], [0.045 * sx, 0, 0], ACT_GREEN, arrowW, undefined, 1)

  // Iterative 200× denoising loop arc from Euler back to Random Augment
  ctx.addMiniArrow(
    [0.08 * sx, -0.28 * sy, 0],
    [-0.12 * sx, -0.27 * sy, 0],
    PARAM_AMBER,
    arrowW * 0.85,
    [
      [0.05 * sx, -0.42 * sy, 0],
      [-0.09 * sx, -0.42 * sy, 0],
    ],
    1,
    0.4
  )
  ctx.addLoopBadge('200x loop', [-0.02 * sx, -0.46 * sy, 0.14 * sz], 0.9)

  // 4. Final 3D Complex [N_samples, N_atom, 3]
  ctx.addMiniArrow([0.115 * sx, 0, 0], [0.21 * sx, 0, 0], ACT_GREEN, arrowW, undefined, 1)
  ctx.addSlab(
    [0.32 * sx, 0, 0],
    [0.2 * sx, 0.62 * sy, 0.46 * sz],
    'point-cloud',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'final-coords',
      label: '3D Complex [N_atom, 3]',
      topicId: 'edm-diffusion',
      codeRefKey: 'euler-step',
      color: block.color,
    }
  )
  ctx.addMiniLabel(
    '3D Complex [N_atom, 3]',
    [0.32 * sx, -0.38 * sy, 0.18 * sz],
    accent,
    0.84,
    'final-coords'
  )

  // Exit stub
  ctx.addMiniArrow([0.43 * sx, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW * 1.1, undefined, 1)
}

export const diffusionSamplerPlugin: DetailBuilderPlugin = {
  kind: 'diffusion-sampler',
  build(ctx, block) {
    buildDiffusionSampler(ctx, block)
  },
}
