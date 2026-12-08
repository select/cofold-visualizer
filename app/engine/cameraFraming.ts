export interface CameraFrameInput {
  min: [number, number, number]
  max: [number, number, number]
  fovDeg: number
  aspect: number
  preferredDir?: [number, number, number]
  padding?: number
  minDist?: number
  targetYOffset?: number
}

export interface CameraFrameResult {
  position: [number, number, number]
  target: [number, number, number]
}

const MAX_HORIZONTAL_FOV_RAD = (72 * Math.PI) / 180

/**
 * Computes vertical FOV (degrees) for a given viewport aspect ratio.
 * Keeps standard 44°/46° framing on regular viewports, while capping horizontal FOV
 * at ~72° on ultra-wide strips (e.g. stacked Compare viewports) to avoid fish-eye
 * perspective skew at the left and right edges.
 */
export function computeFovForAspect(aspect: number): number {
  const safeAspect = Math.max(0.25, Number.isFinite(aspect) ? aspect : 1.6)
  if (safeAspect < 1.1) return 46
  const maxTanHalfH = Math.tan(MAX_HORIZONTAL_FOV_RAD / 2)
  const vFovDeg = (2 * Math.atan(maxTanHalfH / safeAspect) * 180) / Math.PI
  return Math.max(10, Math.min(44, vFovDeg))
}

/**
 * Determines whether an external-output plate driven by a block should be unioned
 * into the camera framing box. Overview always includes all external outputs;
 * focused steps only include directly adjacent output plates so long-range
 * connections (e.g. diffusion coords → far-right CIF output) do not zoom out
 * across unrelated intermediate stages.
 */

export function shouldIncludeExternalOutputInFrame(
  blockPlateIndex: number,
  outputPlateIndex: number,
  isOverview: boolean
): boolean {
  if (isOverview) return true
  if (blockPlateIndex < 0 || outputPlateIndex < 0) return false
  return Math.abs(outputPlateIndex - blockPlateIndex) <= 1
}

type Vec3 = [number, number, number]

const DEFAULT_VIEW_DIR: Vec3 = [0.08, 0.22, 0.97]

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2])
  if (len < 1e-8) return [0, 0, 1]
  return [v[0] / len, v[1] / len, v[2] / len]
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function resolveViewDirection(preferredDir?: Vec3): Vec3 {
  if (!preferredDir) {
    return normalize3(DEFAULT_VIEW_DIR)
  }
  const len = Math.hypot(preferredDir[0], preferredDir[1], preferredDir[2])
  if (!Number.isFinite(len) || len < 1e-5) {
    return normalize3(DEFAULT_VIEW_DIR)
  }
  const [nx, ny, nz] = [preferredDir[0] / len, preferredDir[1] / len, preferredDir[2] / len]
  const az = clamp(Math.atan2(nx, nz), -0.45, 0.45)
  const el = clamp(Math.asin(clamp(ny, -1, 1)), 0.12, 0.52)
  const cosEl = Math.cos(el)
  return [Math.sin(az) * cosEl, Math.sin(el), Math.cos(az) * cosEl]
}

/**
 * Computes a perspective camera position and target that frames the given axis-aligned
 * bounding box cleanly across arbitrary aspect ratios without clipping any corner.
 */
export function computeCameraFrameForBox(input: CameraFrameInput): CameraFrameResult {
  const { min, max, fovDeg, aspect, preferredDir, padding = 1.28, minDist = 12 } = input
  const targetYOffset = input.targetYOffset ?? 0

  const center: Vec3 = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2 + targetYOffset,
    (min[2] + max[2]) / 2,
  ]

  const hx = Math.max(0.1, (max[0] - min[0]) / 2)
  const hy = Math.max(0.1, (max[1] - min[1]) / 2) + Math.abs(targetYOffset)
  const hz = Math.max(0.1, (max[2] - min[2]) / 2)

  const safeAspect = Math.max(0.45, Number.isFinite(aspect) && aspect > 0 ? aspect : 1)
  const safeFovDeg = clamp(Number.isFinite(fovDeg) ? fovDeg : 44, 15, 110)
  const vFov = (safeFovDeg * Math.PI) / 180
  const tanHalfV = Math.tan(vFov / 2)
  const hFov = 2 * Math.atan(tanHalfV * safeAspect)
  const tanHalfH = Math.tan(hFov / 2)

  const viewDir = resolveViewDirection(preferredDir)
  const forward: Vec3 = [-viewDir[0], -viewDir[1], -viewDir[2]]

  const rawRight = cross3(forward, [0, 1, 0])
  const rightLen = Math.hypot(rawRight[0], rawRight[1], rawRight[2])
  const right: Vec3 = rightLen > 1e-6 ? normalize3(rawRight) : [1, 0, 0]
  const up = normalize3(cross3(right, forward))

  const projW = 2 * (Math.abs(right[0]) * hx + Math.abs(right[1]) * hy + Math.abs(right[2]) * hz)
  const projH = 2 * (Math.abs(up[0]) * hx + Math.abs(up[1]) * hy + Math.abs(up[2]) * hz)
  const projD =
    2 * (Math.abs(viewDir[0]) * hx + Math.abs(viewDir[1]) * hy + Math.abs(viewDir[2]) * hz)

  const distV = projH / 2 / tanHalfV
  const distH = projW / 2 / tanHalfH
  const dist = Math.max(minDist, Math.max(distV, distH) * padding + projD / 2)

  return {
    target: center,
    position: [
      center[0] + viewDir[0] * dist,
      center[1] + viewDir[1] * dist,
      center[2] + viewDir[2] * dist,
    ],
  }
}
