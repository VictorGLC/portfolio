import { BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, Vector3, type Object3D } from 'three'
import { glassWidth, glassHeight } from './terminalLayout'

/** A folga até o bisel do CRT separa o último anel de vidro (25,6 mm) da moldura (27 mm). */
export function isGlassVertex({ x, y, z }: Vector3) {
  return z > -0.0263 && z < -0.0005 && Math.abs(x) <= 0.1964 && Math.abs(y) <= 0.1478
}

function findMonitor(scene: Object3D) {
  let crt: Mesh | undefined
  scene.traverse((obj) => {
    if (obj instanceof Mesh && obj.material.name === 'Bake_crt') crt = obj
  })
  if (!crt || !crt.geometry.index) throw Error('CRT indisponível')
  return crt
}

/** Reutiliza a curvatura do GLB. A desmontagem restaura o índice do equipamento e libera o vidro. */
export function splitCRT(scene: Object3D) {
  const anchor = scene.getObjectByName('anchor_projects')!
  const crt = findMonitor(scene)

  const geometry = crt.geometry
  const original = geometry.index!
  const position = geometry.getAttribute('position')
  const local = new Matrix4().copy(anchor.matrixWorld).invert().multiply(crt.matrixWorld)
  const forward = new Vector3(0, 0, 1).applyQuaternion(anchor.getWorldQuaternion(crt.quaternion.clone()))
  const origin = anchor.getWorldPosition(new Vector3())
  const right = new Vector3(forward.z, 0, -forward.x).normalize()
  const project = (point: Vector3) => {
    const p = point.clone().sub(origin)
    return [p.dot(right) / glassWidth + 0.5, p.y / glassHeight + 0.5]
  }

  const face = new Uint8Array(position.count)
  const v = new Vector3()
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(local)
    if (isGlassVertex(v)) face[i] = 1
  }

  const frame: number[] = []
  const glass: number[] = []
  const uv: number[] = []
  for (let i = 0; i < original.count; i += 3) {
    const a = original.getX(i),
      b = original.getX(i + 1),
      c = original.getX(i + 2)
    if (!face[a] || !face[b] || !face[c]) {
      frame.push(a, b, c)
      continue
    }
    for (const vertex of [a, b, c]) {
      v.fromBufferAttribute(position, vertex).applyMatrix4(crt.matrixWorld)
      glass.push(v.x, v.y, v.z)
      uv.push(...project(v))
    }
  }
  if (!glass.length) throw Error('Vidro do CRT ausente')
  const screen = new BufferGeometry()
  screen.setAttribute('position', new Float32BufferAttribute(glass, 3))
  screen.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return {
    screen,
    origin,
    mount() {
      geometry.setIndex(frame)
      return () => {
        geometry.setIndex(original)
        screen.dispose()
      }
    },
  }
}
