import { Vector3, type Object3D } from 'three'
import { fitZoom, type Size } from '../scene/camera/framing'
import type { CameraTarget } from '../scene/camera/useCameraFlight'
import type { SceneTarget } from '../scene/interaction/SceneTargets'
import { silhouette } from '../scene/interaction/silhouette'
import { lineCenter, lineWidth, lineHeight } from '../features/gallery/Gallery'
import type { Key } from '../content'

export const FIXED_TARGETS: Key[] = ['projects', 'about']
export const SECTION_KEYS: Key[] = [...FIXED_TARGETS, 'gallery']

// Medidas físicas no diorama.blend, em metros. O enquadramento do CRT inclui o bisel.
const BOARD_SCALE = 0.9
const MURAL = { width: 1.09 * BOARD_SCALE, height: 0.731 * BOARD_SCALE }
const LINE = { width: lineWidth, height: lineHeight }
const CRT = { width: 0.415, height: 0.316 }
const SCREEN_HEIGHT = 0.2954

type Target = CameraTarget & SceneTarget & { frame?: Size }

function anchor(scene: Object3D, name: string, material: string) {
  const object = scene.getObjectByName(name)
  if (!object) throw new Error(`Âncora ausente na cena: ${name}`)
  const direction = object.getWorldDirection(new Vector3())
  const pos = object.getWorldPosition(new Vector3())
  return { pos, angle: Math.atan2(direction.x, direction.z), project: silhouette(scene, material, pos) }
}

function inDryingLine(a: Vector3, b: Vector3, c: Vector3) {
  const x = (a.x + b.x + c.x) / 3
  const y = (a.y + b.y + c.y) / 3
  const z = (a.z + b.z + c.z) / 3
  return x >= -1.42 && x <= 0.27 && y >= 1.38 && y <= 1.75 && z >= -1.525 && z <= -1.39
}

export function sectionAnchors(scene: Object3D) {
  scene.updateMatrixWorld(true)
  return {
    projects: anchor(scene, 'anchor_projects', 'Bake_crt'),
    about: anchor(scene, 'anchor_about', 'Bake_mural'),
    gallery: {
      pos: lineCenter,
      angle: 0,
      project: silhouette(scene, 'Bake_equipamentos', lineCenter, inDryingLine),
    },
  }
}

function projectedSize(size: Size, zoom: number) {
  return { width: size.width * zoom, height: size.height * zoom }
}

/** O mesmo enquadramento determina o zoom final e a área de clique fora da peça. */
export function sectionTargets(anchors: ReturnType<typeof sectionAnchors>, size: Size): Record<Key, Target> {
  const muralZoom = fitZoom(size, MURAL, { width: 0.94, height: 0.9 })
  const lineZoom = fitZoom(size, LINE, { width: 0.94, height: 0.88 })
  return {
    projects: {
      ...anchors.projects,
      label: 'Projetos — computador',
      hitArea: { width: 0.41, height: 0.37 },
      zoom: fitZoom(size, CRT),
      wideApproach: false,
      maskHalfHeight: SCREEN_HEIGHT * 0.72,
    },
    about: {
      ...anchors.about,
      label: 'Sobre Mim — mural',
      hitArea: { width: 0.77, height: 0.57 },
      zoom: muralZoom,
      wideApproach: true,
      maskHalfHeight: MURAL.height * 0.56,
      frame: projectedSize(MURAL, muralZoom),
    },
    gallery: {
      ...anchors.gallery,
      label: 'Galeria — varal de fotografias',
      hitArea: { width: 0.9, height: 0.42 },
      zoom: lineZoom,
      wideApproach: false,
      maskHalfHeight: LINE.height * 0.6,
      frame: projectedSize(LINE, lineZoom),
    },
  }
}
