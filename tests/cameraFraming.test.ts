import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  computeCameraFrameForBox,
  computeFovForAspect,
  shouldIncludeExternalOutputInFrame,
} from '~/engine/cameraFraming'

function assertAllCornersInsideFrustum(
  min: [number, number, number],
  max: [number, number, number],
  fovDeg: number,
  aspect: number,
  preferredDir?: [number, number, number]
) {
  const frame = computeCameraFrameForBox({ min, max, fovDeg, aspect, preferredDir })

  const cam = new THREE.PerspectiveCamera(fovDeg, aspect, 0.2, 600)
  cam.position.set(...frame.position)
  cam.lookAt(...frame.target)
  cam.updateMatrixWorld(true)

  const corners: [number, number, number][] = [
    [min[0], min[1], min[2]],
    [min[0], min[1], max[2]],
    [min[0], max[1], min[2]],
    [min[0], max[1], max[2]],
    [max[0], min[1], min[2]],
    [max[0], min[1], max[2]],
    [max[0], max[1], min[2]],
    [max[0], max[1], max[2]],
  ]

  for (const c of corners) {
    const projected = new THREE.Vector3(...c).project(cam)
    expect(projected.x).toBeGreaterThanOrEqual(-1)
    expect(projected.x).toBeLessThanOrEqual(1)
    expect(projected.y).toBeGreaterThanOrEqual(-1)
    expect(projected.y).toBeLessThanOrEqual(1)
    expect(projected.z).toBeGreaterThanOrEqual(-1)
    expect(projected.z).toBeLessThanOrEqual(1)
  }

  return frame
}

describe('computeCameraFrameForBox', () => {
  const boxMin: [number, number, number] = [-26, -3.5, -2.2]
  const boxMax: [number, number, number] = [-14, 3.8, 2.2]

  it('fits all 8 corners cleanly at 16:9 wide aspect ratio', () => {
    assertAllCornersInsideFrustum(boxMin, boxMax, 44, 16 / 9)
  })

  it('fits all 8 corners cleanly at 1:1 split aspect ratio', () => {
    assertAllCornersInsideFrustum(boxMin, boxMax, 44, 1)
  })

  it('fits all 8 corners cleanly at 3:4 narrow aspect ratio', () => {
    assertAllCornersInsideFrustum(boxMin, boxMax, 46, 3 / 4)
  })

  it('pulls the camera further back on narrower aspect ratios for wide boxes', () => {
    const wide = computeCameraFrameForBox({ min: boxMin, max: boxMax, fovDeg: 44, aspect: 16 / 9 })
    const split = computeCameraFrameForBox({ min: boxMin, max: boxMax, fovDeg: 44, aspect: 1 })
    const narrow = computeCameraFrameForBox({ min: boxMin, max: boxMax, fovDeg: 46, aspect: 3 / 4 })

    const dist = (f: typeof wide) =>
      Math.hypot(
        f.position[0] - f.target[0],
        f.position[1] - f.target[1],
        f.position[2] - f.target[2]
      )

    expect(dist(split)).toBeGreaterThan(dist(wide))
    expect(dist(narrow)).toBeGreaterThan(dist(split))
  })

  it('respects preferredDir while clamping extreme tilts', () => {
    const frame = assertAllCornersInsideFrustum(boxMin, boxMax, 44, 1, [20, 40, 2])
    const dx = frame.position[0] - frame.target[0]
    const dy = frame.position[1] - frame.target[1]
    const dz = frame.position[2] - frame.target[2]
    const len = Math.hypot(dx, dy, dz)

    // Elevation clamped <= sin(0.52) ~ 0.497, azimuth clamped <= 0.45 rad so dz stays dominant
    expect(dy / len).toBeLessThanOrEqual(0.51)
    expect(dy / len).toBeGreaterThanOrEqual(0.11)
    expect(dz / len).toBeGreaterThan(0.7)
  })

  it('enforces minimum distance for very small boxes', () => {
    const frame = computeCameraFrameForBox({
      min: [0, 0, 0],
      max: [1, 1, 1],
      fovDeg: 44,
      aspect: 16 / 9,
      minDist: 12,
    })
    const dist = Math.hypot(
      frame.position[0] - frame.target[0],
      frame.position[1] - frame.target[1],
      frame.position[2] - frame.target[2]
    )
    expect(dist).toBeCloseTo(12, 4)
  })
})

describe('computeFovForAspect', () => {
  it('keeps standard 44-46 deg FOV on regular aspect ratios', () => {
    expect(computeFovForAspect(0.8)).toBe(46)
    expect(computeFovForAspect(1.6)).toBe(44)
  })

  it('narrows vertical FOV on ultra-wide strips to cap horizontal FOV around 72 deg', () => {
    const aspect = 6.5
    const vFovDeg = computeFovForAspect(aspect)
    expect(vFovDeg).toBeLessThan(20)
    const hFovDeg =
      (2 * Math.atan(Math.tan(((vFovDeg / 2) * Math.PI) / 180) * aspect) * 180) / Math.PI
    expect(hFovDeg).toBeCloseTo(72, 1)
  })
})

describe('shouldIncludeExternalOutputInFrame', () => {
  it('always includes external outputs in overview mode', () => {
    expect(shouldIncludeExternalOutputInFrame(5, 8, true)).toBe(true)
    expect(shouldIncludeExternalOutputInFrame(-1, 8, true)).toBe(true)
  })

  it('includes directly adjacent external outputs in focused steps', () => {
    expect(shouldIncludeExternalOutputInFrame(6, 7, false)).toBe(true)
  })

  it('excludes non-adjacent external outputs (e.g. diffusion coords -> far-right CIF plate)', () => {
    expect(shouldIncludeExternalOutputInFrame(5, 8, false)).toBe(false)
    expect(shouldIncludeExternalOutputInFrame(-1, 8, false)).toBe(false)
  })
})
