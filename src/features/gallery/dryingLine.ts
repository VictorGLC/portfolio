import { Vector3, type Object3D } from 'three'
import type { GalleryData } from '../../content'

type Picture = GalleryData['photos'][number]
export type Print = { id: string; pos: Vector3; width: number; height: number; image?: Picture }

// As três reservas vêm do próprio GLB. As dimensões da tira são as do
// Filme e dos três quadros definidos no blockout, em coordenadas do Three.
export function dryingLine(scene: Object3D, gallery: GalleryData) {
  const prints: Print[] = []
  for (let i = 0; i < 3; i++) {
    const slot = scene.getObjectByName('slot_line' + (i + 1))
    if (!slot?.userData.slot_width || !slot.userData.slot_height) return []
    prints.push({
      id: 'print-' + (i + 1),
      image: gallery.photos[i],
      pos: slot.getWorldPosition(new Vector3()),
      width: slot.userData.slot_width,
      height: slot.userData.slot_height,
    })
  }
  prints.push({ id: 'film', pos: new Vector3(-0.095, 1.548, -1.421), width: 0.11, height: 0.294 })
  return prints
}

export const lineCenter = new Vector3(-0.642, 1.545, -1.421)
export const lineWidth = 1.25
export const lineHeight = 0.36

/** O alvo e a animação incluem a borda de papel que circunda a foto no GLB. */
export function printBounds(piece: Print, zoom: number) {
  const pos = piece.pos.clone()
  if (piece.image) pos.y -= 0.003
  const width = zoom * (piece.image ? 0.257 : piece.width)
  const height = zoom * (piece.image ? 0.306 : piece.height)
  return { pos, width, height }
}

export function printOrigin(piece: Print, zoom: number) {
  const { pos, width, height } = printBounds(piece, zoom)
  return { x: (pos.x - lineCenter.x) * zoom, y: (lineCenter.y - pos.y) * zoom, width, height, angle: 0 }
}
