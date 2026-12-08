import * as THREE from 'three'
import type { DetailedBlockSpec, TensorBlock3D } from '~/types/architecture'
import { ACT_GREEN } from './constants'
import type { DetailBuilderContext } from './types'

/**
 * Generic fallback builder that renders `spec.subStages` as a left-to-right pipeline
 * when no custom DetailBuilderPlugin is registered for `spec.kind`.
 */
export function buildGenericSubStages(
  ctx: DetailBuilderContext,
  block: TensorBlock3D,
  spec: DetailedBlockSpec
): void {
  const [sx, sy, sz] = block.size
  const accent = new THREE.Color(block.color).getHex()
  const arrowW = THREE.MathUtils.clamp(sz * 0.038, 0.036, 0.068)
  const stages = spec.subStages?.length ? spec.subStages : [block.shortLabel || block.label]
  const count = stages.length

  const spanX = 0.74 * sx
  const startX = -0.37 * sx
  const stepX = count > 1 ? spanX / (count - 1) : 0
  const stageW =
    count === 1 ? Math.min(0.32 * sx, 1.4) : THREE.MathUtils.clamp(stepX * 0.6, 0.24, 0.2 * sx)
  const stageH = 0.42 * sy
  const stageD = 0.34 * sz
  const labelScale = count > 4 ? 0.74 : 0.86

  let prevExitX = -0.5 * sx

  for (let i = 0; i < count; i++) {
    const label = stages[i]!
    const centerX = count === 1 ? 0 : startX + i * stepX
    const subKey = `stage-${i}`

    ctx.addSlab(
      [centerX, 0, 0],
      [stageW, stageH, stageD],
      block.matrixStyle,
      block.color,
      accent,
      0.94,
      {
        subcomponentKey: subKey,
        label,
        topicId: spec.kind,
        codeRefKey: spec.kind,
        color: block.color,
      }
    )

    const labelY = count > 3 && i % 2 === 1 ? 0.33 * sy : -0.33 * sy
    ctx.addMiniLabel(label, [centerX, labelY, 0.16 * sz], accent, labelScale, subKey)

    const entryX = centerX - stageW * 0.5
    ctx.addMiniArrow([prevExitX, 0, 0], [entryX, 0, 0], ACT_GREEN, arrowW, undefined, 1)
    prevExitX = centerX + stageW * 0.5
  }

  ctx.addMiniArrow([prevExitX, 0, 0], [0.5 * sx, 0, 0], ACT_GREEN, arrowW, undefined, 1)
}
