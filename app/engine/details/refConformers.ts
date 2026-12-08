import * as THREE from 'three'
import type { TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN, WEIGHT_INDIGO, COND_SKY } from './constants'
import type { DetailBuilderContext, DetailBuilderPlugin } from './types'

function buildRefConformers(ctx: DetailBuilderContext, block: TensorBlock3D) {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.04, 0.036, 0.065)

  // 1. Ref 3D Pos (point-cloud), Element + Charge, Atom Name Chars
  ctx.addSlab(
    [-0.34 * sx, 0.24 * sy, -0.1 * sz],
    [0.16 * sx, 0.28 * sy, 0.32 * sz],
    'point-cloud',
    '#10b981',
    0x10b981,
    0.96,
    {
      subcomponentKey: 'ref-coords',
      label: 'Ref Coords [3D]',
      topicId: 'ref-conformers',
      codeRefKey: 'ref-coords',
      color: '#10b981',
    }
  )
  ctx.addMiniLabel(
    'Ref Coords [3D]',
    [-0.34 * sx, 0.44 * sy, -0.02 * sz],
    0x10b981,
    0.78,
    'ref-coords'
  )

  ctx.addSlab(
    [-0.34 * sx, -0.22 * sy, 0.1 * sz],
    [0.16 * sx, 0.26 * sy, 0.32 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'element-charge',
      label: 'Element & Charge',
      topicId: 'ref-conformers',
      codeRefKey: 'ref-coords',
      color: block.color,
    }
  )
  ctx.addMiniLabel(
    'Element & Charge',
    [-0.34 * sx, -0.42 * sy, 0.16 * sz],
    accent,
    0.78,
    'element-charge'
  )

  // 2. Covalent Bond Topology (local-window)
  ctx.addSlab(
    [-0.04 * sx, -0.18 * sy, 0.12 * sz],
    [0.18 * sx, 0.34 * sy, 0.36 * sz],
    'local-window',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'bond-topology',
      label: 'Bond Topology',
      topicId: 'ref-conformers',
      codeRefKey: 'bond-topology',
      color: '#6366f1',
    }
  )
  ctx.addMiniLabel(
    'Bond Topology',
    [-0.04 * sx, -0.42 * sy, 0.18 * sz],
    WEIGHT_INDIGO,
    0.8,
    'bond-topology'
  )

  // Atom feature projection bar
  ctx.addBar(
    [-0.04 * sx, 0.2 * sy, -0.08 * sz],
    [0.06 * sx, 0.32 * sy, 0.28 * sz],
    COND_SKY,
    0.92,
    {
      subcomponentKey: 'atom-name-chars',
      label: 'Atom Name Chars',
      topicId: 'ref-conformers',
      codeRefKey: 'ref-coords',
      color: '#38bdf8',
    }
  )
  ctx.addMiniLabel(
    'Atom Name Chars',
    [-0.04 * sx, 0.42 * sy, -0.02 * sz],
    COND_SKY,
    0.78,
    'atom-name-chars'
  )

  // Arrows from inputs -> projection & topology
  ctx.addMiniArrow(
    [-0.25 * sx, 0.24 * sy, -0.1 * sz],
    [-0.08 * sx, 0.2 * sy, -0.08 * sz],
    ACT_GREEN,
    arrowW * 0.9,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [-0.25 * sx, -0.22 * sy, 0.1 * sz],
    [-0.14 * sx, -0.18 * sy, 0.12 * sz],
    ACT_GREEN,
    arrowW * 0.9,
    undefined,
    1
  )

  // 3. Outputs: Atom Features [128] + Atom Pair [16]
  ctx.addSlab(
    [0.28 * sx, 0.18 * sy, -0.06 * sz],
    [0.18 * sx, 0.3 * sy, 0.34 * sz],
    'sequence',
    block.color,
    accent,
    0.96,
    {
      subcomponentKey: 'atom-features',
      label: 'Atom Features [128]',
      topicId: 'ref-conformers',
      codeRefKey: 'ref-coords',
      color: block.color,
    }
  )
  ctx.addMiniLabel(
    'Atom Features [128]',
    [0.28 * sx, 0.4 * sy, 0.04 * sz],
    accent,
    0.8,
    'atom-features'
  )

  ctx.addSlab(
    [0.28 * sx, -0.2 * sy, 0.08 * sz],
    [0.18 * sx, 0.28 * sy, 0.34 * sz],
    'pair',
    '#6366f1',
    WEIGHT_INDIGO,
    0.96,
    {
      subcomponentKey: 'atom-pair',
      label: 'Atom Pair [16]',
      topicId: 'ref-conformers',
      codeRefKey: 'bond-topology',
      color: '#6366f1',
    }
  )
  ctx.addMiniLabel(
    'Atom Pair [16]',
    [0.28 * sx, -0.42 * sy, 0.18 * sz],
    WEIGHT_INDIGO,
    0.8,
    'atom-pair'
  )

  ctx.addMiniArrow(
    [-0.005 * sx, 0.2 * sy, -0.08 * sz],
    [0.18 * sx, 0.18 * sy, -0.06 * sz],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [0.055 * sx, -0.18 * sy, 0.12 * sz],
    [0.18 * sx, -0.2 * sy, 0.08 * sz],
    WEIGHT_INDIGO,
    arrowW,
    undefined,
    1
  )

  // Exit stubs
  ctx.addMiniArrow(
    [0.38 * sx, 0.18 * sy, -0.06 * sz],
    [0.5 * sx, 0.06 * sy, 0],
    ACT_GREEN,
    arrowW,
    undefined,
    1
  )
  ctx.addMiniArrow(
    [0.38 * sx, -0.2 * sy, 0.08 * sz],
    [0.5 * sx, -0.06 * sy, 0],
    WEIGHT_INDIGO,
    arrowW,
    undefined,
    0
  )
}

export const refConformersPlugin: DetailBuilderPlugin = {
  kind: 'ref-conformers',
  build(ctx, block) {
    buildRefConformers(ctx, block)
  },
}
