import { Box3, BufferAttribute, Mesh, Vector3, type Object3D } from 'three'
import type { Print } from './dryingLine'

function worldVertices(mesh: Mesh) {
  mesh.updateWorldMatrix(true, false)
  const geo = mesh.geometry
  const pos = geo.getAttribute('position')
  const count = pos.count
  const wx = new Float32Array(count)
  const wy = new Float32Array(count)
  const wz = new Float32Array(count)
  const v = new Vector3()
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
    wx[i] = v.x
    wy[i] = v.y
    wz[i] = v.z
  }
  return { wx, wy, wz }
}

type Vertices = ReturnType<typeof worldVertices>

/** Agrupa triângulos conectados, unindo também as costuras de UV com tolerância de 0,1 mm. */
function connectedComponents({ wx, wy, wz }: Vertices, idx: BufferAttribute['array']) {
  const count = wx.length
  const parent = Int32Array.from({ length: count }, (_, i) => i)
  const find = (x: number) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const union = (a: number, b: number) => {
    a = find(a)
    b = find(b)
    if (a !== b) parent[a] = b
  }

  const byPos = new Map<string, number>()
  for (let i = 0; i < count; i++) {
    const key = Math.round(wx[i] * 10000) + ',' + Math.round(wy[i] * 10000) + ',' + Math.round(wz[i] * 10000)
    const prev = byPos.get(key)
    if (prev !== undefined) union(i, prev)
    else byPos.set(key, i)
  }
  for (let i = 0; i < idx.length; i += 3) {
    union(idx[i], idx[i + 1])
    union(idx[i + 1], idx[i + 2])
  }
  return find
}

function componentBounds({ wx, wy, wz }: Vertices, find: (index: number) => number) {
  const bounds = new Map<number, Box3>()
  const point = new Vector3()
  for (let i = 0; i < wx.length; i++) {
    const root = find(i)
    const box = bounds.get(root) ?? new Box3()
    box.expandByPoint(point.set(wx[i], wy[i], wz[i]))
    bounds.set(root, box)
  }
  return bounds
}

// A faixa estreita do varal exclui os prendedores e a parede.
function printOwners(bounds: Map<number, Box3>, prints: Print[]) {
  const ownerByRoot = new Map<number, string>()
  for (const [root, { min, max }] of bounds) {
    if (min.y <= 1.38 || max.y >= 1.7 || min.z <= -1.43 || max.z >= -1.415 || min.x <= -1.3 || max.x >= 0)
      continue
    const centerX = (min.x + max.x) / 2
    const match = prints.find((print) => Math.abs(centerX - print.pos.x) < 0.14)
    if (match) ownerByRoot.set(root, match.id)
  }
  return ownerByRoot
}

/** Prepara um índice por peça para ocultar apenas o objeto levado à inspeção. */
export function lineMask(scene: Object3D, prints: Print[]) {
  let found: Mesh | undefined
  scene.traverse((obj) => {
    if (obj instanceof Mesh && obj.material.name === 'Bake_equipamentos') found = obj
  })
  if (!found || !found.geometry.index) return null
  const geo = found.geometry
  const baseIndex = geo.index!
  const idx = baseIndex.array
  const vertices = worldVertices(found)
  const find = connectedComponents(vertices, idx)
  const ownerByRoot = printOwners(componentBounds(vertices, find), prints)
  const IndexArray = idx instanceof Uint32Array ? Uint32Array : Uint16Array
  const without: Record<string, BufferAttribute> = {}
  for (const p of prints) {
    const filtered: number[] = []
    for (let i = 0; i < idx.length; i += 3) {
      if (ownerByRoot.get(find(idx[i])) === p.id) continue
      filtered.push(idx[i], idx[i + 1], idx[i + 2])
    }
    without[p.id] = new BufferAttribute(new IndexArray(filtered), 1)
  }

  return { geometry: geo, all: baseIndex, without }
}
