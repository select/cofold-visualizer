import type { OverviewWaveConfig } from '~/types/architecture'

export const OVERVIEW_CAMERA_FOLLOW_MAX_DIST = 28
export const DEFAULT_SCENE_WIDTH = 104

export function computeSceneFitDistance(
  sceneWidth: number,
  fovDeg: number,
  aspect: number
): number {
  if (sceneWidth <= 0 || fovDeg <= 0 || aspect <= 0) return OVERVIEW_CAMERA_FOLLOW_MAX_DIST
  const halfFovRad = (fovDeg * Math.PI) / 360
  const denom = 2 * Math.tan(halfFovRad) * Math.max(0.2, aspect)
  return sceneWidth / denom
}

export interface StagePlateWaveInput {
  index: number
  phase: number
  width: number
  x: number
  y: number
  z: number
}

export interface WeightedStagePlate {
  x: number
  y: number
  z: number
  glow: number
}

export interface FollowTargetPoint {
  x: number
  y: number
  z: number
  totalGlow: number
}

export function computeWaveGlow(activeWaveT: number, center: number, width = 0.085): number {
  if (activeWaveT < 0 || width <= 0) return 0
  const d = Math.abs(activeWaveT - center)
  return Math.exp(-Math.pow(d / width, 2))
}

export function computeCycleGlow(
  activeWaveT: number,
  center: number,
  width = 0.022,
  trunkWindow: [number, number] = [0.26, 0.64],
  trunkCycles = 3
): number {
  if (activeWaveT < 0 || trunkCycles <= 0) return 0
  const [tStart, tEnd] = trunkWindow
  const span = tEnd - tStart
  if (span <= 0) return 0
  let best = 0
  for (let k = 0; k < trunkCycles; k++) {
    const c = tStart + ((k + center) / trunkCycles) * span
    const g = computeWaveGlow(activeWaveT, c, width)
    if (g > best) best = g
  }
  return best
}

export function computeStagePlateGlow(
  _plateIndex: number,
  phase: number,
  width: number,
  activeWaveT: number,
  recyclePhase?: number | null,
  trunkWindow?: [number, number],
  trunkCycles?: number
): number {
  let sGlow = computeWaveGlow(activeWaveT, phase, width)
  const effectiveRecyclePhase = recyclePhase ?? null
  if (effectiveRecyclePhase !== null) {
    sGlow = Math.max(
      sGlow,
      computeCycleGlow(activeWaveT, effectiveRecyclePhase, 0.032, trunkWindow, trunkCycles)
    )
  }
  return sGlow
}

export function computeActivePlateTarget(
  plates: readonly WeightedStagePlate[],
  minGlowThreshold = 0.02
): FollowTargetPoint | null {
  let weightSum = 0
  let wx = 0
  let wy = 0
  let wz = 0

  for (const plate of plates) {
    if (plate.glow < minGlowThreshold) continue
    // Square the glow so the primary active stage leads while adjacent stages blend smoothly.
    const w = plate.glow * plate.glow
    weightSum += w
    wx += plate.x * w
    wy += plate.y * w
    wz += plate.z * w
  }

  if (weightSum <= 0) return null

  return {
    x: wx / weightSum,
    y: wy / weightSum,
    z: wz / weightSum,
    totalGlow: weightSum,
  }
}

export function shouldFollowOverviewWave(params: {
  isOverviewWave: boolean
  targetDist: number
  cameraFlying: boolean
  isUserDraggingControls: boolean
  maxFollowDist?: number
}): boolean {
  const maxDist = params.maxFollowDist ?? OVERVIEW_CAMERA_FOLLOW_MAX_DIST
  return (
    params.isOverviewWave &&
    params.targetDist < maxDist &&
    !params.cameraFlying &&
    !params.isUserDraggingControls
  )
}

export function computeFollowAlpha(dt: number, speed = 3.0): number {
  if (dt <= 0 || speed <= 0) return 0
  return 1 - Math.exp(-speed * dt)
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/**
 * Scales the overview wave speed down when zoomed in so close-up viewing
 * doesn't rush past individual stages. Returns 1.0 at or beyond maxFollowDist.
 */
export function computeZoomWaveTimeScale(
  targetDist: number,
  maxFollowDist = OVERVIEW_CAMERA_FOLLOW_MAX_DIST,
  minCloseDist = 8,
  minScale = 0.35
): number {
  if (targetDist >= maxFollowDist) return 1
  const t = clamp01((targetDist - minCloseDist) / (maxFollowDist - minCloseDist))
  const eased = t * t * (3 - 2 * t)
  return minScale + (1 - minScale) * eased
}

/**
 * Slows down wave progression in shorter-phase regions when configured via
 * `waveConfig.dwellSegments` so every stage gets balanced screen time.
 * Defaults to uniform 1.0x speed when no dwell segments are configured.
 */
export function computeAreaDwellScale(
  activeWaveT: number,
  waveConfig?: OverviewWaveConfig
): number {
  if (activeWaveT < 0) return 1
  const segments = waveConfig?.dwellSegments
  if (!segments || segments.length === 0) return 1

  let scale = waveConfig.initialDwellScale ?? 1
  for (const seg of segments) {
    const t = smoothstep(seg.transition[0], seg.transition[1], activeWaveT)
    scale = scale + (seg.scale - scale) * t
  }
  return scale
}

export function computeEffectiveWaveSpeed(
  targetDist: number,
  activeWaveT: number,
  maxFollowDist = OVERVIEW_CAMERA_FOLLOW_MAX_DIST,
  waveConfig?: OverviewWaveConfig
): number {
  const zoomScale = computeZoomWaveTimeScale(targetDist, maxFollowDist)
  if (targetDist >= maxFollowDist) return zoomScale
  // Blend in area dwell scaling as the user zooms in
  const dwellBlend = 1 - clamp01((targetDist - 12) / (maxFollowDist - 12))
  const dwellScale = computeAreaDwellScale(activeWaveT, waveConfig)
  const effectiveDwell = 1 + (dwellScale - 1) * dwellBlend
  return zoomScale * effectiveDwell
}

/**
 * Returns a 0..1 blend factor for the between-cycle overview pause:
 * 0 during the active wave, smoothly blending to 1 during the pause so the
 * full 3D architecture is shown at un-dimmed opacity.
 */
export function computeOverviewPauseBlend(
  pauseRemaining: number,
  pauseDuration: number,
  fadeDuration = 0.25
): number {
  if (pauseRemaining <= 0 || pauseDuration <= 0) return 0
  if (fadeDuration <= 0) return 1
  const elapsed = Math.max(0, pauseDuration - pauseRemaining)
  const fadeIn = clamp01(elapsed / fadeDuration)
  const fadeOut = clamp01(pauseRemaining / fadeDuration)
  const t = Math.min(fadeIn, fadeOut)
  return t * t * (3 - 2 * t)
}
