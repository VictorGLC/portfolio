import { type Box3, Mesh, Vector3, type Object3D, type OrthographicCamera } from 'three'

const GRID = 320
const PAD = 6
const ISO = 128
const SIMPLIFY_EPS = 0.65
const STROKE_PX = 1.15
const MIN_LOOP_AREA = 30

type Point = [number, number]
type Crossing = { to: number; x: number; y: number }
export type TriangleFilter = (a: Vector3, b: Vector3, c: Vector3) => boolean
export type SilhouetteOptions = {
  fillBoxes?: readonly Box3[]
  occlude?: { material: string; filter: TriangleFilter }
}

// Cada caso do Marching Squares (bits: TL=8, TR=4, BR=2, BL=1) lista pares de arestas [de, para]
// com arestas 0=topo, 1=direita, 2=baixo, 3=esquerda, orientadas com o interior à esquerda.
const SEGMENTS: readonly (readonly [number, number])[][] = [
  [],
  [[3, 2]],
  [[2, 1]],
  [[3, 1]],
  [[1, 0]],
  [
    [3, 0],
    [1, 2],
  ],
  [[2, 0]],
  [[3, 0]],
  [[0, 3]],
  [[0, 2]],
  [
    [0, 1],
    [2, 3],
  ],
  [[0, 1]],
  [[1, 3]],
  [[1, 2]],
  [[2, 3]],
  [],
]

const SADDLE_ALT: Record<number, readonly (readonly [number, number])[]> = {
  5: [
    [3, 2],
    [1, 0],
  ],
  10: [
    [0, 3],
    [2, 1],
  ],
}

let sharedCanvas: HTMLCanvasElement | null = null
let sharedCtx: CanvasRenderingContext2D | null = null

function scratchContext() {
  if (!sharedCtx) {
    sharedCanvas = document.createElement('canvas')
    sharedCanvas.width = GRID
    sharedCanvas.height = GRID
    sharedCtx = sharedCanvas.getContext('2d', { willReadFrequently: true })
  }
  return sharedCtx
}

function appendMeshPositions(mesh: Mesh, origin: Vector3, coords: number[], filter?: TriangleFilter) {
  const { index, attributes } = mesh.geometry
  const pos = attributes.position
  const count = index?.count ?? pos.count
  const read = (i: number, out: Vector3) =>
    out.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld)
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  for (let i = 0; i < count; i += 3) {
    read(i, a)
    read(i + 1, b)
    read(i + 2, c)
    if (filter && !filter(a, b, c)) continue
    coords.push(
      a.x - origin.x,
      a.y - origin.y,
      a.z - origin.z,
      b.x - origin.x,
      b.y - origin.y,
      b.z - origin.z,
      c.x - origin.x,
      c.y - origin.y,
      c.z - origin.z,
    )
  }
}

const BOX_TRIANGLES: readonly (readonly [number, number, number])[] = [
  [0, 2, 1],
  [0, 3, 2],
  [4, 5, 6],
  [4, 6, 7],
  [0, 1, 5],
  [0, 5, 4],
  [2, 3, 7],
  [2, 7, 6],
  [0, 4, 7],
  [0, 7, 3],
  [1, 2, 6],
  [1, 6, 5],
]

function appendBoxPositions(box: Box3, origin: Vector3, coords: number[]) {
  const { min, max } = box
  const corners: readonly [number, number, number][] = [
    [min.x - origin.x, min.y - origin.y, min.z - origin.z],
    [max.x - origin.x, min.y - origin.y, min.z - origin.z],
    [max.x - origin.x, max.y - origin.y, min.z - origin.z],
    [min.x - origin.x, max.y - origin.y, min.z - origin.z],
    [min.x - origin.x, min.y - origin.y, max.z - origin.z],
    [max.x - origin.x, min.y - origin.y, max.z - origin.z],
    [max.x - origin.x, max.y - origin.y, max.z - origin.z],
    [min.x - origin.x, max.y - origin.y, max.z - origin.z],
  ]
  for (const [ia, ib, ic] of BOX_TRIANGLES) {
    coords.push(...corners[ia], ...corners[ib], ...corners[ic])
  }
}

function collectPositions(
  scene: Object3D,
  material: string,
  origin: Vector3,
  filter?: TriangleFilter,
  fillBoxes?: readonly Box3[],
): Float32Array {
  const coords: number[] = []
  scene.traverse((mesh) => {
    if (mesh instanceof Mesh && mesh.material.name === material) {
      appendMeshPositions(mesh, origin, coords, filter)
    }
  })
  if (fillBoxes) {
    for (const box of fillBoxes) appendBoxPositions(box, origin, coords)
  }
  return Float32Array.from(coords)
}

function projectToBuffer(positions: Float32Array, camera: OrthographicCamera, proj: Float32Array) {
  const m = camera.matrixWorld.elements
  const rx = m[0]
  const ry = m[1]
  const rz = m[2]
  const dx = -m[4]
  const dy = -m[5]
  const dz = -m[6]
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
    const px = positions[i]
    const py = positions[i + 1]
    const pz = positions[i + 2]
    const u = px * rx + py * ry + pz * rz
    const v = px * dx + py * dy + pz * dz
    proj[j] = u
    proj[j + 1] = v
    if (u < minX) minX = u
    if (u > maxX) maxX = u
    if (v < minY) minY = v
    if (v > maxY) maxY = v
  }
  return { minX, minY, maxX, maxY }
}

function edgeKey(x: number, y: number, side: number) {
  if (side === 0) return (y * GRID + x) * 2
  if (side === 1) return (y * GRID + (x + 1)) * 2 + 1
  if (side === 2) return ((y + 1) * GRID + x) * 2
  return (y * GRID + x) * 2 + 1
}

function edgePoint(
  x: number,
  y: number,
  side: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): Point {
  const lerp = (a: number, b: number) => (b === a ? 0.5 : (ISO - a) / (b - a))
  if (side === 0) return [x + lerp(tl, tr), y]
  if (side === 1) return [x + 1, y + lerp(tr, br)]
  if (side === 2) return [x + lerp(bl, br), y + 1]
  return [x, y + lerp(tl, bl)]
}

function cellPairs(tl: number, tr: number, br: number, bl: number) {
  const code = (tl >= ISO ? 8 : 0) | (tr >= ISO ? 4 : 0) | (br >= ISO ? 2 : 0) | (bl >= ISO ? 1 : 0)
  if (code === 0 || code === 15) return null
  if ((code === 5 || code === 10) && tl + tr + br + bl >= ISO * 4) return SADDLE_ALT[code]
  return SEGMENTS[code]
}

function buildCrossings(alpha: Uint8ClampedArray) {
  const next = new Map<number, Crossing>()
  for (let y = 0; y < GRID - 1; y++) {
    const row = y * GRID
    const nextRow = row + GRID
    for (let x = 0; x < GRID - 1; x++) {
      const tl = alpha[(row + x) * 4 + 3]
      const tr = alpha[(row + x + 1) * 4 + 3]
      const br = alpha[(nextRow + x + 1) * 4 + 3]
      const bl = alpha[(nextRow + x) * 4 + 3]
      const pairs = cellPairs(tl, tr, br, bl)
      if (!pairs) continue
      for (const [fromSide, toSide] of pairs) {
        const [px, py] = edgePoint(x, y, fromSide, tl, tr, br, bl)
        next.set(edgeKey(x, y, fromSide), { to: edgeKey(x, y, toSide), x: px, y: py })
      }
    }
  }
  return next
}

function traceContours(next: Map<number, Crossing>) {
  const visited = new Set<number>()
  const loops: Point[][] = []
  for (const start of next.keys()) {
    if (visited.has(start)) continue
    const loop: Point[] = []
    let key: number | undefined = start
    while (key !== undefined && !visited.has(key)) {
      visited.add(key)
      const node = next.get(key)
      if (!node) break
      loop.push([node.x, node.y])
      key = node.to
    }
    if (loop.length >= 3) loops.push(loop)
  }
  return loops
}

function simplifyArc(points: Point[], start: number, end: number, out: Point[]) {
  const [ax, ay] = points[start]
  const [bx, by] = points[end]
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  let farthest = -1
  let maxDistSq = SIMPLIFY_EPS * SIMPLIFY_EPS
  for (let i = start + 1; i < end; i++) {
    const [px, py] = points[i]
    const cross = (px - ax) * dy - (py - ay) * dx
    const distSq = lenSq > 0 ? (cross * cross) / lenSq : (px - ax) ** 2 + (py - ay) ** 2
    if (distSq > maxDistSq) {
      maxDistSq = distSq
      farthest = i
    }
  }
  if (farthest !== -1) {
    simplifyArc(points, start, farthest, out)
    out.pop()
    simplifyArc(points, farthest, end, out)
  } else {
    out.push(points[start], points[end])
  }
}

function simplifyLoop(loop: Point[]) {
  let split = 1
  let best = 0
  for (let i = 1; i < loop.length; i++) {
    const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2
    if (d > best) {
      best = d
      split = i
    }
  }
  const firstHalf: Point[] = []
  const secondHalf: Point[] = []
  simplifyArc(loop, 0, split, firstHalf)
  simplifyArc([...loop.slice(split), loop[0]], 0, loop.length - split, secondHalf)
  return [...firstHalf.slice(0, -1), ...secondHalf.slice(0, -1)]
}

function polygonArea(points: Point[]) {
  let area = 0
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i]
    const [x1, y1] = points[(i + 1) % points.length]
    area += x0 * y1 - x1 * y0
  }
  return Math.abs(area) * 0.5
}

function formatLoops(loops: Point[][], ox: number, oy: number, invScale: number) {
  const parts: string[] = []
  for (const raw of loops) {
    if (polygonArea(raw) < MIN_LOOP_AREA) continue
    const loop = simplifyLoop(raw)
    if (loop.length < 3) continue
    const coords = loop.map(([x, y]) => {
      const wx = ox + (x - PAD) * invScale
      const wy = oy + (y - PAD) * invScale
      return `${wx.toFixed(4)} ${wy.toFixed(4)}`
    })
    parts.push('M' + coords[0] + 'L' + coords.slice(1).join('L') + 'Z')
  }
  return parts.join(' ')
}

function traceProjectedTriangles(
  ctx: CanvasRenderingContext2D,
  proj: Float32Array,
  ox: number,
  oy: number,
  scale: number,
) {
  ctx.beginPath()
  for (let i = 0; i < proj.length; i += 6) {
    const ax = PAD + (proj[i] - ox) * scale
    const ay = PAD + (proj[i + 1] - oy) * scale
    const bx = PAD + (proj[i + 2] - ox) * scale
    const by = PAD + (proj[i + 3] - oy) * scale
    const cx = PAD + (proj[i + 4] - ox) * scale
    const cy = PAD + (proj[i + 5] - oy) * scale
    ctx.moveTo(ax, ay)
    if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) >= 0) {
      ctx.lineTo(bx, by)
      ctx.lineTo(cx, cy)
    } else {
      ctx.lineTo(cx, cy)
      ctx.lineTo(bx, by)
    }
    ctx.closePath()
  }
}

/** Projeta a silhueta exata da malha 3D via Canvas2D + Marching Squares subpixel. */
export function silhouette(
  scene: Object3D,
  material: string,
  origin: Vector3,
  filter?: TriangleFilter,
  options?: SilhouetteOptions,
) {
  const positions = collectPositions(scene, material, origin, filter, options?.fillBoxes)
  const proj = new Float32Array((positions.length / 3) * 2)
  const occludePos = options?.occlude
    ? collectPositions(scene, options.occlude.material, origin, options.occlude.filter)
    : null
  const occludeProj = occludePos ? new Float32Array((occludePos.length / 3) * 2) : null

  return (camera: OrthographicCamera) => {
    const ctx = scratchContext()
    if (!ctx || positions.length === 0) return ''
    const { minX, minY, maxX, maxY } = projectToBuffer(positions, camera, proj)
    const span = Math.max(1e-4, maxX - minX, maxY - minY)
    const inner = GRID - PAD * 2
    const scale = inner / span
    const ox = minX - (span - (maxX - minX)) * 0.5
    const oy = minY - (span - (maxY - minY)) * 0.5

    ctx.clearRect(0, 0, GRID, GRID)
    traceProjectedTriangles(ctx, proj, ox, oy, scale)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = STROKE_PX
    ctx.lineJoin = 'round'
    ctx.stroke()

    if (occludePos && occludeProj && occludePos.length > 0) {
      projectToBuffer(occludePos, camera, occludeProj)
      ctx.globalCompositeOperation = 'destination-out'
      traceProjectedTriangles(ctx, occludeProj, ox, oy, scale)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
    }

    const { data } = ctx.getImageData(0, 0, GRID, GRID)
    return formatLoops(traceContours(buildCrossings(data)), ox, oy, 1 / scale)
  }
}
