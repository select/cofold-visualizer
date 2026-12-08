import * as THREE from 'three'
import type { MatrixStyle, SubcomponentMeta, TensorBlock3D } from '~/types/architecture'
import {
  ACT_GREEN,
  FRAME_GRAY,
  HOVER_RED,
  buildDetailWithRegistry,
  getDetailBaseSize,
  getDetailSlicePortY,
  type DetailBuilderContext as DetailBuilderContextApi,
} from './details'
import {
  createMiniLabelSprite,
  createRecycleLoopBadgeSprite,
  createTensorMatrixTexture,
} from './textures'

export interface DetailedBlockVisual {
  group: THREE.Group
  frameLine: THREE.LineSegments
  frameMat: THREE.LineBasicMaterial
  miniLabels: THREE.Sprite[]
  detailSize: [number, number, number]
  detailZBounds: [number, number]
  stackCount: number
  isStackMulti: boolean
  stackHitMeshes: THREE.Mesh[]
  subcomponentHitMeshes: THREE.Mesh[]
  setStackMulti: (multi: boolean) => void
  setHoveredSlice: (sliceIndex: number | null) => void
  setHoveredSubcomponent: (subcomponentKey: string | null) => void
  setSelectedSubcomponent: (subcomponentKey: string | null) => void
  update: (dt: number, isFlowPlaying: boolean) => void
  setLabelsVisible: (visible: boolean) => void
  updateLabelScales: (camDist: number) => void
  setHighlighted: (
    selected: boolean,
    hovered: boolean,
    isFocused: boolean,
    isDark: boolean,
    docActive?: boolean
  ) => void
  dispose: () => void
}

interface MiniFlowTrack {
  curve: THREE.CatmullRomCurve3
  ribbonMat: THREE.MeshBasicMaterial
  baseOpacity: number
  beads: THREE.Mesh[]
  offsets: number[]
  speed: number
}

interface SliceBucket {
  group: THREE.Group
  slabMaterials: THREE.MeshStandardMaterial[]
  edgeMaterials: THREE.LineBasicMaterial[]
  flowTracks: MiniFlowTrack[]
  frameMat: THREE.LineBasicMaterial | null
  hitMesh: THREE.Mesh | null
  opacityMul: number
}

function buildFlatRibbonArrowGeometry(
  curve: THREE.CatmullRomCurve3,
  shaftWidth: number,
  headWidth: number,
  headLength: number,
  segments = 20
): THREE.BufferGeometry {
  const totalLen = Math.max(0.05, curve.getLength())
  const effectiveHeadLen = Math.min(headLength, totalLen * 0.44)
  const shaftEndFrac = Math.max(0.12, (totalLen - effectiveHeadLen) / totalLen)

  const p0 = curve.getPointAt(0)
  const p1 = curve.getPointAt(1)
  const avgDir = p1.clone().sub(p0)
  if (avgDir.lengthSq() > 1e-6) {
    avgDir.normalize()
  } else {
    avgDir.set(1, 0, 0)
  }
  const refNormal =
    Math.abs(avgDir.z) < 0.88 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)

  const sideAt = (t: number): THREE.Vector3 => {
    const tan = curve.getTangentAt(t).normalize()
    const side = new THREE.Vector3().crossVectors(tan, refNormal)
    if (side.lengthSq() < 1e-6) {
      side.set(1, 0, 0)
    } else {
      side.normalize()
    }
    return side
  }

  const positions: number[] = []
  const indices: number[] = []
  const halfShaft = shaftWidth * 0.5

  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * shaftEndFrac
    const pt = curve.getPointAt(t)
    const side = sideAt(t)
    const left = pt.clone().addScaledVector(side, halfShaft)
    const right = pt.clone().addScaledVector(side, -halfShaft)
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z)

    if (i < segments) {
      const b = i * 2
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
    }
  }

  // Oriented flat triangular arrowhead seamlessly integrated at tip
  const headBase = curve.getPointAt(shaftEndFrac)
  const headSide = sideAt(shaftEndFrac)
  const halfHead = headWidth * 0.5
  const headLeft = headBase.clone().addScaledVector(headSide, halfHead)
  const headRight = headBase.clone().addScaledVector(headSide, -halfHead)
  const tip = curve.getPointAt(1)

  const headBaseIdx = positions.length / 3
  positions.push(
    headLeft.x,
    headLeft.y,
    headLeft.z,
    headRight.x,
    headRight.y,
    headRight.z,
    tip.x,
    tip.y,
    tip.z
  )
  indices.push(headBaseIdx, headBaseIdx + 1, headBaseIdx + 2)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

class DetailBuilderContext implements DetailBuilderContextApi {
  public readonly group = new THREE.Group()
  public readonly miniLabels: THREE.Sprite[] = []
  public readonly slices: SliceBucket[] = []
  public readonly stackHitMeshes: THREE.Mesh[] = []
  public readonly subcomponentHitMeshes: THREE.Mesh[] = []
  public readonly subcomponentGroups = new Map<
    string,
    {
      meta: SubcomponentMeta
      meshes: THREE.Mesh[]
      slabMaterials: THREE.MeshStandardMaterial[]
      edgeMaterials: THREE.LineBasicMaterial[]
    }
  >()

  private currentSlice: SliceBucket
  private currentSliceIndex = 0
  private readonly geometries: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []
  private readonly textures: THREE.Texture[] = []
  private readonly texCache = new Map<string, THREE.CanvasTexture>()
  private readonly beadGeo = new THREE.SphereGeometry(0.03, 7, 7)
  private zOffset = 0
  private includeLabels = true

  constructor(
    private readonly block: TensorBlock3D,
    private readonly isDark: boolean
  ) {
    this.geometries.push(this.beadGeo)
    this.currentSlice = this.createSliceBucket(0)
    this.slices.push(this.currentSlice)
  }

  private createSliceBucket(zOffset: number): SliceBucket {
    const g = new THREE.Group()
    g.position.z = zOffset
    this.group.add(g)
    return {
      group: g,
      slabMaterials: [],
      edgeMaterials: [],
      flowTracks: [],
      frameMat: null,
      hitMesh: null,
      opacityMul: 1,
    }
  }

  public beginSlice(index: number, zOffset: number, includeLabels: boolean): SliceBucket {
    this.zOffset = 0
    this.includeLabels = includeLabels
    this.currentSliceIndex = index
    if (index === 0) {
      this.currentSlice.group.position.z = zOffset
      return this.currentSlice
    }
    const bucket = this.createSliceBucket(zOffset)
    this.slices.push(bucket)
    this.currentSlice = bucket
    return bucket
  }

  public setDefaultTarget() {
    this.zOffset = 0
    this.includeLabels = true
    this.currentSliceIndex = 0
    this.currentSlice = this.slices[0]!
  }

  public addSliceFrame(size: [number, number, number], color: THREE.Color, sliceIndex: number) {
    const geo = new THREE.BoxGeometry(size[0], size[1], size[2])
    const edges = new THREE.EdgesGeometry(geo)
    this.geometries.push(geo, edges)
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: this.isDark ? 0.24 : 0.22,
    })
    this.materials.push(mat)
    this.currentSlice.frameMat = mat
    const wire = new THREE.LineSegments(edges, mat)
    wire.userData = { blockId: this.block.id, stackSliceIndex: sliceIndex }
    this.currentSlice.group.add(wire)

    const hitMat = new THREE.MeshBasicMaterial({ visible: false })
    this.materials.push(hitMat)
    const hitMesh = new THREE.Mesh(geo, hitMat)
    hitMesh.userData = { blockId: this.block.id, stackSliceIndex: sliceIndex }
    this.currentSlice.group.add(hitMesh)
    this.currentSlice.hitMesh = hitMesh
    this.stackHitMeshes.push(hitMesh)
  }

  private getTexture(style: MatrixStyle, color: string): THREE.CanvasTexture {
    const key = `${style}:${color}:${this.isDark ? 'd' : 'l'}`
    const cached = this.texCache.get(key)
    if (cached) return cached
    const tex = createTensorMatrixTexture(style, color, this.isDark)
    this.texCache.set(key, tex)
    this.textures.push(tex)
    return tex
  }

  private registerSubcomponentMesh(
    mesh: THREE.Mesh,
    mat: THREE.MeshStandardMaterial,
    lineMat: THREE.LineBasicMaterial,
    sub?: Omit<SubcomponentMeta, 'blockId'>
  ) {
    if (!sub) return
    const meta: SubcomponentMeta = {
      blockId: this.block.id,
      subcomponentKey: sub.subcomponentKey,
      label: sub.label,
      topicId: sub.topicId,
      codeRefKey: sub.codeRefKey,
      color: sub.color,
    }
    mesh.userData = {
      blockId: this.block.id,
      sliceIndex: this.currentSliceIndex,
      subcomponent: meta,
      subcomponentKey: meta.subcomponentKey,
      label: meta.label,
      topicId: meta.topicId,
      codeRefKey: meta.codeRefKey,
    }
    if (this.currentSliceIndex === 0) {
      this.subcomponentHitMeshes.push(mesh)
      let grp = this.subcomponentGroups.get(sub.subcomponentKey)
      if (!grp) {
        grp = { meta, meshes: [], slabMaterials: [], edgeMaterials: [] }
        this.subcomponentGroups.set(sub.subcomponentKey, grp)
      }
      grp.meshes.push(mesh)
      grp.slabMaterials.push(mat)
      grp.edgeMaterials.push(lineMat)
    }
  }

  public addSlab(
    pos: [number, number, number],
    size: [number, number, number],
    style: MatrixStyle,
    colorHex: string,
    edgeColor: number,
    opacity = 0.96,
    sub?: Omit<SubcomponentMeta, 'blockId'>
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(size[0], size[1], size[2])
    const edges = new THREE.EdgesGeometry(geo)
    this.geometries.push(geo, edges)

    const tex = this.getTexture(style, colorHex)
    const desatTex = this.getTexture(style, '#94a3b8')
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.06,
      transparent: true,
      opacity,
    })
    mat.userData.origMap = tex
    mat.userData.desatMap = desatTex
    mat.userData.origColor = mat.color.clone()
    this.materials.push(mat)
    this.currentSlice.slabMaterials.push(mat)

    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(pos[0], pos[1], pos[2] + this.zOffset)
    mesh.userData = { blockId: this.block.id }
    this.currentSlice.group.add(mesh)

    const lineMat = new THREE.LineBasicMaterial({
      color: edgeColor,
      transparent: true,
      opacity: this.isDark ? 0.62 : 0.56,
    })
    lineMat.userData.origColor = lineMat.color.clone()
    this.materials.push(lineMat)
    this.currentSlice.edgeMaterials.push(lineMat)
    const wire = new THREE.LineSegments(edges, lineMat)
    wire.userData = { blockId: this.block.id }
    mesh.add(wire)

    this.registerSubcomponentMesh(mesh, mat, lineMat, sub)
    return mesh
  }

  public addBar(
    pos: [number, number, number],
    size: [number, number, number],
    colorHex: number,
    opacity = 0.92,
    sub?: Omit<SubcomponentMeta, 'blockId'>
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(size[0], size[1], size[2])
    const edges = new THREE.EdgesGeometry(geo)
    this.geometries.push(geo, edges)

    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.32,
      metalness: 0.14,
      transparent: true,
      opacity,
    })
    mat.userData.origColor = mat.color.clone()
    this.materials.push(mat)
    this.currentSlice.slabMaterials.push(mat)

    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(pos[0], pos[1], pos[2] + this.zOffset)
    mesh.userData = { blockId: this.block.id }
    this.currentSlice.group.add(mesh)

    const lineMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: this.isDark ? 0.32 : 0.38,
    })
    lineMat.userData.origColor = lineMat.color.clone()
    this.materials.push(lineMat)
    this.currentSlice.edgeMaterials.push(lineMat)
    mesh.add(new THREE.LineSegments(edges, lineMat))

    this.registerSubcomponentMesh(mesh, mat, lineMat, sub)
    return mesh
  }

  public addMiniArrow(
    from: [number, number, number],
    to: [number, number, number],
    colorHex: number,
    width: number,
    controlPoints?: Array<[number, number, number]>,
    beadCount = 1,
    speed = 0.46
  ) {
    const oz = this.zOffset
    const pts = [from, ...(controlPoints ?? []), to].map(
      p => new THREE.Vector3(p[0], p[1], p[2] + oz)
    )
    const curve = new THREE.CatmullRomCurve3(pts)
    const headWidth = width * 2.05
    const headLength = Math.min(width * 2.5, Math.max(0.06, curve.getLength() * 0.4))
    const geo = buildFlatRibbonArrowGeometry(curve, width, headWidth, headLength)
    this.geometries.push(geo)

    const baseOpacity = 0.48
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    ribbonMat.userData.origColor = ribbonMat.color.clone()
    this.materials.push(ribbonMat)

    const mesh = new THREE.Mesh(geo, ribbonMat)
    mesh.renderOrder = 4
    mesh.userData = { blockId: this.block.id }
    this.currentSlice.group.add(mesh)

    const beads: THREE.Mesh[] = []
    const offsets: number[] = []
    for (let i = 0; i < beadCount; i++) {
      const beadMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
      })
      this.materials.push(beadMat)
      const bead = new THREE.Mesh(this.beadGeo, beadMat)
      bead.renderOrder = 6
      bead.userData = { blockId: this.block.id }
      this.currentSlice.group.add(bead)
      beads.push(bead)
      offsets.push(i / Math.max(1, beadCount))
    }

    this.currentSlice.flowTracks.push({ curve, ribbonMat, baseOpacity, beads, offsets, speed })
  }

  public addMiniLabel(
    text: string,
    pos: [number, number, number],
    accentHex?: number,
    scaleMultiplier = 1,
    subcomponentKey?: string
  ) {
    const sprite = createMiniLabelSprite(text, accentHex)
    if (subcomponentKey) {
      sprite.userData.subcomponentKey = subcomponentKey
    }
    this.registerLabelSprite(sprite, pos, 0.22 * scaleMultiplier)
  }

  public addLoopBadge(text: string, pos: [number, number, number], scaleMultiplier = 1) {
    const sprite = createRecycleLoopBadgeSprite(text, this.isDark)
    this.registerLabelSprite(sprite, pos, 0.22 * scaleMultiplier)
  }

  private registerLabelSprite(
    sprite: THREE.Sprite,
    pos: [number, number, number],
    rawBaseH: number
  ) {
    if (!this.includeLabels) {
      if (sprite.material.map) sprite.material.map.dispose()
      sprite.material.dispose()
      return
    }
    if (sprite.material.map) {
      this.textures.push(sprite.material.map)
    }
    this.materials.push(sprite.material)

    const [sx] = this.block.size
    const sizeScale = THREE.MathUtils.clamp(sx / 4.8, 0.58, 1.0)
    const aspect = (sprite.userData.aspect as number) || 2.5
    const baseH = rawBaseH * sizeScale
    const baseW = baseH * aspect
    sprite.userData.baseSize = [baseW, baseH]
    sprite.scale.set(baseW, baseH, 1)
    sprite.position.set(pos[0], pos[1], pos[2] + this.zOffset)
    sprite.renderOrder = 21
    sprite.visible = false
    this.currentSlice.group.add(sprite)
    this.miniLabels.push(sprite)
  }

  public dispose() {
    for (const t of this.textures) t.dispose()
    for (const g of this.geometries) g.dispose()
    for (const m of this.materials) m.dispose()
    this.textures.length = 0
    this.geometries.length = 0
    this.materials.length = 0
    this.texCache.clear()
  }
}

export function buildInPlaceDetailedBlock(
  block: TensorBlock3D,
  isDark: boolean
): DetailedBlockVisual | null {
  const spec = block.detailedSpec
  if (!spec) return null

  const [, , sz] = block.size
  const stackCount = Math.max(1, block.stackCount ?? 1)
  // Dynamically expand detail bounding box when needed so flows stay strictly Left-to-Right without squashing
  const [baseW, baseH, baseD] = getDetailBaseSize(block, spec)

  const sliceD =
    stackCount === 1 ? baseD : stackCount >= 12 ? 0.75 : Math.min(Math.max(sz * 0.85, 0.75), 1.1)
  const sliceGap = stackCount === 1 ? 0 : stackCount >= 12 ? 0.25 : 0.3
  const totalD = stackCount === 1 ? baseD : stackCount * sliceD + (stackCount - 1) * sliceGap
  // Align front-most slice front face with simplified block front face (+sz / 2); push backward (-Z) only
  const frontCenterZ = stackCount === 1 ? 0 : sz / 2 - sliceD / 2
  const multiCenterZ = stackCount === 1 ? 0 : sz / 2 - totalD / 2

  const singleSize: [number, number, number] = [baseW, baseH, baseD]
  const multiSize: [number, number, number] = [baseW, baseH, totalD]
  const singleZBounds: [number, number] =
    stackCount === 1
      ? [-baseD / 2, baseD / 2]
      : [frontCenterZ - sliceD / 2, frontCenterZ + sliceD / 2]
  const multiZBounds: [number, number] =
    stackCount === 1 ? [-baseD / 2, baseD / 2] : [sz / 2 - totalD, sz / 2]
  const detailBlock: TensorBlock3D = { ...block, size: singleSize }
  const ctx = new DetailBuilderContext(detailBlock, isDark)
  const baseColor = new THREE.Color(block.color)

  // Translucent outer architectural frame box (single view vs multi view)
  const singleFrameGeo = new THREE.BoxGeometry(baseW, baseH, stackCount === 1 ? baseD : sliceD)
  const frameEdgesGeo = new THREE.EdgesGeometry(singleFrameGeo)
  singleFrameGeo.dispose()
  const frameMat = new THREE.LineBasicMaterial({
    color: FRAME_GRAY,
    transparent: true,
    opacity: isDark ? 0.36 : 0.32,
  })
  const frameLine = new THREE.LineSegments(frameEdgesGeo, frameMat)
  frameLine.position.z = frontCenterZ
  frameLine.userData = { blockId: block.id }
  ctx.group.add(frameLine)

  const docFrameMat = new THREE.LineBasicMaterial({
    color: baseColor,
    transparent: true,
    opacity: 0.9,
  })
  const docFrameLine = new THREE.LineSegments(frameEdgesGeo, docFrameMat)
  docFrameLine.position.z = frontCenterZ
  docFrameLine.scale.set(1.012, 1.012, 1.012)
  docFrameLine.visible = false
  ctx.group.add(docFrameLine)

  let multiFrameEdgesGeo: THREE.EdgesGeometry | null = null
  let multiFrameLine: THREE.LineSegments | null = null
  let docMultiFrameLine: THREE.LineSegments | null = null
  let stackFlowGroup: THREE.Group | null = null
  const stackFlowGeometries: THREE.BufferGeometry[] = []
  const stackFlowMaterials: THREE.Material[] = []
  const stackFlowTracks: Array<{
    curve: THREE.CatmullRomCurve3
    bead: THREE.Mesh
    offset: number
    speed: number
  }> = []

  if (stackCount === 1) {
    buildDetailWithRegistry(ctx, detailBlock, spec)
  } else {
    const multiFrameGeo = new THREE.BoxGeometry(baseW, baseH, totalD)
    multiFrameEdgesGeo = new THREE.EdgesGeometry(multiFrameGeo)
    multiFrameGeo.dispose()
    multiFrameLine = new THREE.LineSegments(multiFrameEdgesGeo, frameMat)
    multiFrameLine.position.z = multiCenterZ
    multiFrameLine.visible = false
    multiFrameLine.userData = { blockId: block.id }
    ctx.group.add(multiFrameLine)

    docMultiFrameLine = new THREE.LineSegments(multiFrameEdgesGeo, docFrameMat)
    docMultiFrameLine.position.z = multiCenterZ
    docMultiFrameLine.scale.set(1.012, 1.012, 1.012)
    docMultiFrameLine.visible = false
    ctx.group.add(docMultiFrameLine)

    const sliceBlock: TensorBlock3D = { ...block, size: [baseW, baseH, sliceD] }
    const grayColor = new THREE.Color(FRAME_GRAY)
    for (let i = 0; i < stackCount; i++) {
      const zOffset = frontCenterZ - i * (sliceD + sliceGap)
      const isFrontSlice = i === 0
      ctx.beginSlice(i, zOffset, isFrontSlice)
      ctx.addSliceFrame([baseW, baseH, sliceD], grayColor, i)
      buildDetailWithRegistry(ctx, sliceBlock, spec)
    }
    ctx.setDefaultTarget()

    // Sequential inter-slice flow arrows connecting copy i -> copy i+1 (visible in multi view)
    stackFlowGroup = new THREE.Group()
    stackFlowGroup.visible = false
    ctx.group.add(stackFlowGroup)

    const isDeepStack = stackCount > 8
    const stepZ = sliceD + sliceGap
    const yPort = getDetailSlicePortY(spec, baseH)
    const yArc = -0.5 * baseH - 0.16
    const shaftWidth = isDeepStack ? 0.032 : 0.052
    const headWidth = shaftWidth * 2.2
    const headLength = isDeepStack ? 0.14 : 0.2
    const arrowOpacity = isDeepStack ? 0.34 : 0.62

    const arrowMat = new THREE.MeshBasicMaterial({
      color: ACT_GREEN,
      transparent: true,
      opacity: arrowOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    stackFlowMaterials.push(arrowMat)

    const stackBeadGeo = new THREE.SphereGeometry(isDeepStack ? 0.024 : 0.032, 7, 7)
    const stackBeadMat = new THREE.MeshBasicMaterial({
      color: ACT_GREEN,
      transparent: true,
      opacity: 0.92,
    })
    stackFlowGeometries.push(stackBeadGeo)
    stackFlowMaterials.push(stackBeadMat)

    const connectorCount = stackCount - 1
    for (let i = 0; i < connectorCount; i++) {
      const zFrom = frontCenterZ - i * stepZ
      const zTo = frontCenterZ - (i + 1) * stepZ
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.5 * baseW, yPort, zFrom),
        new THREE.Vector3(0.5 * baseW + 0.22, yArc, zFrom - stepZ * 0.22),
        new THREE.Vector3(0, yArc - 0.08, (zFrom + zTo) * 0.5),
        new THREE.Vector3(-0.5 * baseW - 0.22, yArc, zTo + stepZ * 0.22),
        new THREE.Vector3(-0.5 * baseW, yPort, zTo),
      ])

      const arrowGeo = buildFlatRibbonArrowGeometry(curve, shaftWidth, headWidth, headLength, 24)
      stackFlowGeometries.push(arrowGeo)

      const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat)
      arrowMesh.renderOrder = 4
      arrowMesh.userData = { blockId: block.id }
      stackFlowGroup.add(arrowMesh)

      const bead = new THREE.Mesh(stackBeadGeo, stackBeadMat)
      bead.renderOrder = 6
      bead.visible = false
      bead.userData = { blockId: block.id }
      stackFlowGroup.add(bead)

      stackFlowTracks.push({
        curve,
        bead,
        offset: (i * 0.23) % 1,
        speed: isDeepStack ? 0.34 : 0.42,
      })
    }
  }

  let isStackMulti = false
  let hoveredSliceIndex: number | null = null
  let hoveredSubKey: string | null = null
  let selectedSubKey: string | null = null
  let lastHighlight = {
    selected: false,
    hovered: false,
    isFocused: false,
    dark: isDark,
    docActive: false,
  }
  const whiteColor = new THREE.Color(0xffffff)

  const applyHighlight = () => {
    const { selected, hovered, isFocused, dark, docActive } = lastHighlight
    const unfocusedOpacity = dark ? 0.42 : 0.16
    const targetOpacity = selected || hovered ? 1.0 : isFocused ? 0.95 : unfocusedOpacity
    const baseFrameOpacity = docActive
      ? 0.9
      : selected || hovered
        ? dark
          ? 0.85
          : 0.9
        : isFocused
          ? dark
            ? 0.4
            : 0.35
          : 0.12
    frameMat.opacity = baseFrameOpacity
    frameMat.color.copy(docActive ? baseColor : new THREE.Color(FRAME_GRAY))
    docFrameLine.visible = docActive && (!isStackMulti || stackCount === 1)
    if (docMultiFrameLine) docMultiFrameLine.visible = docActive && isStackMulti && stackCount > 1

    // Always reset subcomponent mesh scales idempotently before applying spotlight
    for (const grp of ctx.subcomponentGroups.values()) {
      for (const m of grp.meshes) {
        m.scale.setScalar(1.0)
      }
    }

    const selectedGroup = selectedSubKey ? ctx.subcomponentGroups.get(selectedSubKey) : undefined
    const hoveredGroup = hoveredSubKey ? ctx.subcomponentGroups.get(hoveredSubKey) : undefined
    const hasSubSpotlight = Boolean(selectedGroup || hoveredGroup)

    for (let i = 0; i < ctx.slices.length; i++) {
      const slice = ctx.slices[i]!
      const mul = slice.opacityMul
      const isFaded = mul < 0.99
      const isFrontSlice = i === 0

      for (const mat of slice.slabMaterials) {
        const subDimMul =
          isFrontSlice && hasSubSpotlight && !isFaded
            ? selectedGroup
              ? dark
                ? 0.42
                : 0.32
              : 0.85
            : 1.0
        mat.opacity = targetOpacity * mul * subDimMul
        if (mat.userData.origMap && mat.userData.desatMap) {
          const nextMap = isFaded
            ? (mat.userData.desatMap as THREE.Texture)
            : (mat.userData.origMap as THREE.Texture)
          if (mat.map !== nextMap) {
            mat.map = nextMap
            mat.needsUpdate = true
          }
        } else if (mat.userData.origColor) {
          const orig = mat.userData.origColor as THREE.Color
          if (isFaded) {
            const luma = orig.r * 0.299 + orig.g * 0.587 + orig.b * 0.114
            mat.color.setRGB(luma, luma, luma)
          } else {
            mat.color.copy(orig)
          }
        }
        if (isFrontSlice && selectedGroup && !isFaded) {
          mat.emissive.setHex(0x000000)
          mat.emissiveIntensity = 0
        } else if (selected && !isFaded) {
          mat.emissive.copy(baseColor)
          mat.emissiveIntensity = 0.24
        } else if (hovered && !isFaded) {
          mat.emissive.copy(baseColor)
          mat.emissiveIntensity = 0.14
        } else {
          mat.emissive.setHex(0x000000)
          mat.emissiveIntensity = 0
        }
      }

      for (const lm of slice.edgeMaterials) {
        const subEdgeOpacity =
          isFrontSlice && selectedGroup && !isFaded
            ? 0.25
            : (selected || hovered ? 0.78 : isFocused ? 0.5 : 0.16) * mul
        lm.opacity = subEdgeOpacity
        if (lm.userData.origColor) {
          const orig = lm.userData.origColor as THREE.Color
          if (isFaded) {
            const luma = orig.r * 0.299 + orig.g * 0.587 + orig.b * 0.114
            lm.color.setRGB(luma, luma, luma)
          } else {
            lm.color.copy(orig)
          }
        }
      }

      for (const track of slice.flowTracks) {
        track.ribbonMat.opacity =
          (selected || hovered ? 0.62 : isFocused ? track.baseOpacity : 0.12) * mul
        if (track.ribbonMat.userData.origColor) {
          const orig = track.ribbonMat.userData.origColor as THREE.Color
          if (isFaded) {
            const luma = orig.r * 0.299 + orig.g * 0.587 + orig.b * 0.114
            track.ribbonMat.color.setRGB(luma, luma, luma)
          } else {
            track.ribbonMat.color.copy(orig)
          }
        }
      }

      if (slice.frameMat) {
        if (hoveredSliceIndex === i) {
          slice.frameMat.color.setHex(i === 0 ? ACT_GREEN : HOVER_RED)
          slice.frameMat.opacity = 1.0
        } else {
          slice.frameMat.color.setHex(FRAME_GRAY)
          slice.frameMat.opacity = (dark ? 0.28 : 0.24) * mul
        }
      }
    }

    // Apply spotlight to hovered and selected subcomponent groups (slice 0)
    if (hoveredGroup && hoveredGroup !== selectedGroup) {
      const hoverEmissive = hoveredGroup.meta.color
        ? new THREE.Color(hoveredGroup.meta.color)
        : baseColor
      for (const mat of hoveredGroup.slabMaterials) {
        mat.opacity = 1.0
        mat.emissive.copy(hoverEmissive)
        mat.emissiveIntensity = 0.38
      }
      for (const lm of hoveredGroup.edgeMaterials) {
        lm.color.setHex(dark ? 0xffffff : 0x0f172a)
        lm.opacity = 0.95
      }
      for (const m of hoveredGroup.meshes) {
        m.scale.setScalar(1.05)
      }
    }

    if (selectedGroup) {
      const selBase = selectedGroup.meta.color
        ? new THREE.Color(selectedGroup.meta.color)
        : baseColor
      const selEmissive = selBase.clone().lerp(whiteColor, 0.35)
      for (const mat of selectedGroup.slabMaterials) {
        mat.opacity = 1.0
        mat.emissive.copy(selEmissive)
        mat.emissiveIntensity = 0.55
      }
      for (const lm of selectedGroup.edgeMaterials) {
        lm.color.setHex(dark ? 0xffffff : 0x0f172a)
        lm.opacity = 1.0
      }
      for (const m of selectedGroup.meshes) {
        m.scale.setScalar(1.05)
      }
    }

    // Mini-label emphasis
    for (const sprite of ctx.miniLabels) {
      const sk = sprite.userData.subcomponentKey as string | undefined
      if (hasSubSpotlight) {
        const isMatch = Boolean(sk && (sk === selectedSubKey || sk === hoveredSubKey))
        sprite.material.opacity = isMatch ? 1.0 : 0.35
        sprite.renderOrder = isMatch ? 25 : 21
      } else {
        sprite.material.opacity = 1.0
        sprite.renderOrder = 21
      }
    }
  }

  const applyStackVisibility = () => {
    if (stackCount <= 1) return
    frameLine.visible = !isStackMulti
    if (multiFrameLine) multiFrameLine.visible = isStackMulti
    if (stackFlowGroup) stackFlowGroup.visible = isStackMulti

    for (let i = 0; i < ctx.slices.length; i++) {
      const slice = ctx.slices[i]!
      if (isStackMulti) {
        slice.group.visible = true
        slice.opacityMul = 1.0
        if (slice.hitMesh) slice.hitMesh.visible = true
      } else {
        slice.group.visible = i <= 2
        slice.opacityMul = i === 0 ? 1.0 : i === 1 ? 0.2 : 0.1
        if (slice.hitMesh) slice.hitMesh.visible = i <= 2
      }
    }
    applyHighlight()
  }

  applyStackVisibility()

  const scratch = new THREE.Vector3()

  const visual: DetailedBlockVisual = {
    group: ctx.group,
    frameLine,
    frameMat,
    miniLabels: ctx.miniLabels,
    detailSize: [...singleSize],
    detailZBounds: [...singleZBounds],
    stackCount,
    isStackMulti: false,
    stackHitMeshes: ctx.stackHitMeshes,
    subcomponentHitMeshes: ctx.subcomponentHitMeshes,
    setStackMulti: (multi: boolean) => {
      if (stackCount <= 1) return
      isStackMulti = multi
      visual.isStackMulti = multi
      visual.detailSize = multi ? [...multiSize] : [...singleSize]
      visual.detailZBounds = multi ? [...multiZBounds] : [...singleZBounds]
      applyStackVisibility()
    },
    setHoveredSlice: (sliceIndex: number | null) => {
      if (hoveredSliceIndex === sliceIndex) return
      hoveredSliceIndex = sliceIndex
      applyHighlight()
    },
    setHoveredSubcomponent: (subcomponentKey: string | null) => {
      if (hoveredSubKey === subcomponentKey) return
      hoveredSubKey = subcomponentKey
      applyHighlight()
    },
    setSelectedSubcomponent: (subcomponentKey: string | null) => {
      if (selectedSubKey === subcomponentKey) return
      selectedSubKey = subcomponentKey
      applyHighlight()
    },
    update: (dt: number, isFlowPlaying: boolean) => {
      for (const slice of ctx.slices) {
        if (!slice.group.visible) continue
        for (const track of slice.flowTracks) {
          for (let i = 0; i < track.beads.length; i++) {
            const bead = track.beads[i]!
            bead.visible = isFlowPlaying
            if (!isFlowPlaying) continue
            track.offsets[i] = (track.offsets[i]! + dt * track.speed) % 1
            track.curve.getPointAt(track.offsets[i]!, scratch)
            bead.position.copy(scratch)
          }
        }
      }
      if (isStackMulti && stackFlowTracks.length > 0) {
        for (const track of stackFlowTracks) {
          track.bead.visible = isFlowPlaying
          if (!isFlowPlaying) continue
          track.offset = (track.offset + dt * track.speed) % 1
          track.curve.getPointAt(track.offset, scratch)
          track.bead.position.copy(scratch)
        }
      }
    },
    setLabelsVisible: (visible: boolean) => {
      for (const sprite of ctx.miniLabels) {
        sprite.visible = visible
      }
    },
    updateLabelScales: (camDist: number) => {
      const factor = THREE.MathUtils.clamp(camDist / 11, 0.72, 1.32)
      for (const sprite of ctx.miniLabels) {
        const base = sprite.userData.baseSize as [number, number] | undefined
        if (base) {
          sprite.scale.set(base[0] * factor, base[1] * factor, 1)
        }
      }
    },
    setHighlighted: (
      selected: boolean,
      hovered: boolean,
      isFocused: boolean,
      dark: boolean,
      docActive = false
    ) => {
      lastHighlight = { selected, hovered, isFocused, dark, docActive }
      applyHighlight()
    },
    dispose: () => {
      frameEdgesGeo.dispose()
      multiFrameEdgesGeo?.dispose()
      frameMat.dispose()
      docFrameMat.dispose()
      for (const g of stackFlowGeometries) g.dispose()
      for (const m of stackFlowMaterials) m.dispose()
      stackFlowGeometries.length = 0
      stackFlowMaterials.length = 0
      ctx.dispose()
    },
  }

  return visual
}
