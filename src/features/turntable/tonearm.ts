import { Box3, Euler, MathUtils, Matrix4, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three'

// Coordenadas em metros no GLB. O pivô do braço fica em (1.28, 0.666, -1.367) e o eixo do prato em (1.045, _, -1.235).
const PIVOT = new Vector3(1.28, 0.666, -1.367)
const SPINDLE = new Vector3(1.045, 0.632, -1.235)
const DISC_RADIUS = 0.164
const DISC_MIN_Y = 0.6288
const DISC_MAX_Y = 0.6375

const ARM = new Box3(new Vector3(1.23, 0.6552, -1.37), new Vector3(1.3, 0.68, -1.11))
const CARTRIDGE = new Box3(new Vector3(1.23, 0.629, -1.14), new Vector3(1.27, 0.656, -1.09))

const SWING = MathUtils.degToRad(-26)
const GROOVE_TRAVEL = MathUtils.degToRad(-14)
const GROOVE_SWAY = MathUtils.degToRad(0.55)
const GROOVE_BOB = MathUtils.degToRad(0.28)
const LIFT = MathUtils.degToRad(7)
const CONTACT = MathUtils.degToRad(1.6)

export type DeckPoseOptions = {
  groove?: number
  spin?: number
}

type VertexSlice = {
  vertices: { index: number; offset: Vector3 }[]
  first: number
  count: number
}

/** Eleva a cápsula, percorre do sulco externo ao interno e oscila sutilmente com o giro do disco. */
function tonearmRotation(progress: number, groove: number, spin: number, rotation: Euler) {
  const rise = MathUtils.smootherstep(progress, 0, 0.26)
  const swing = MathUtils.smootherstep(progress, 0.19, 0.75)
  const lower = MathUtils.smootherstep(progress, 0.72, 1)
  const seated = MathUtils.smootherstep(progress, 0.9, 1)
  const track = MathUtils.clamp(groove, 0, 1)
  const pitch = -LIFT * rise + (LIFT - CONTACT) * lower + GROOVE_BOB * Math.cos(spin) * seated
  const yaw = (SWING + GROOVE_TRAVEL * track) * swing + GROOVE_SWAY * Math.sin(spin) * seated
  return rotation.set(pitch, yaw, 0, 'YXZ')
}

function isDiscVertex(point: Vector3) {
  if (point.y < DISC_MIN_Y || point.y > DISC_MAX_Y) return false
  return Math.hypot(point.x - SPINDLE.x, point.z - SPINDLE.z) <= DISC_RADIUS
}

function buildSlice(vertices: { index: number; offset: Vector3 }[]): VertexSlice | null {
  if (!vertices.length) return null
  const first = vertices[0].index
  const count = vertices[vertices.length - 1].index - first + 1
  return { vertices, first, count }
}

function applyTransform(
  position: ReturnType<BufferGeometry['getAttribute']>,
  slice: VertexSlice,
  transform: Matrix4,
  point: Vector3,
) {
  const buffer = 'isInterleavedBufferAttribute' in position ? position.data : position
  const stride = 'stride' in buffer ? buffer.stride : position.itemSize
  for (const { index, offset } of slice.vertices) {
    point.copy(offset).applyMatrix4(transform)
    position.setXYZ(index, point.x, point.y, point.z)
  }
  buffer.addUpdateRange(slice.first * stride, slice.count * stride)
  buffer.needsUpdate = true
}

/** O bake agrupa os equipamentos. Guardamos só os vértices móveis do braço e do vinil relativos aos seus eixos. */
export function bindTonearm(scene: Object3D) {
  const deck = scene.getObjectByName('equipamentos')
  if (!(deck instanceof Mesh)) return null
  const position = deck.geometry.getAttribute('position')
  const armVerts: { index: number; offset: Vector3 }[] = []
  const discVerts: { index: number; offset: Vector3 }[] = []
  const point = new Vector3()

  for (let index = 0; index < position.count; index++) {
    point.fromBufferAttribute(position, index).applyMatrix4(deck.matrixWorld)
    if (ARM.containsPoint(point) || CARTRIDGE.containsPoint(point)) {
      armVerts.push({ index, offset: point.clone().sub(PIVOT) })
    } else if (isDiscVertex(point)) {
      discVerts.push({ index, offset: point.clone().sub(SPINDLE) })
    }
  }

  const armSlice = buildSlice(armVerts)
  if (!armSlice) return null
  const discSlice = buildSlice(discVerts)

  const worldToMesh = deck.matrixWorld.clone().invert()
  const transform = new Matrix4()
  const rotation = new Euler()
  let lastSpin = Number.NaN

  return (progress: number, options: DeckPoseOptions = {}) => {
    const groove = options.groove ?? 0
    const spin = options.spin ?? 0

    transform.makeRotationFromEuler(tonearmRotation(progress, groove, spin, rotation)).setPosition(PIVOT)
    transform.premultiply(worldToMesh)
    applyTransform(position, armSlice, transform, point)

    if (discSlice && spin !== lastSpin) {
      lastSpin = spin
      // Sentido horário visto de cima (-spin), como um LP a 33⅓ RPM.
      transform.makeRotationY(-spin).setPosition(SPINDLE)
      transform.premultiply(worldToMesh)
      applyTransform(position, discSlice, transform, point)
    }

    return rotation.y
  }
}
