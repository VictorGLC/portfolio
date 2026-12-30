import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  SRGBColorSpace,
  Uint16BufferAttribute,
  Vector3,
} from 'three'
import type { GalleryData } from '../../content'
import type { Print } from './dryingLine'

// Tom da luz de segurança refletida em cada folha do varal (da esquerda até a luminária à direita).
export const PRINT_SAFELIGHT: readonly [number, number, number][] = [
  [210, 144, 153],
  [232, 162, 168],
  [240, 176, 180],
]
export const FILM_SAFELIGHT: readonly [number, number, number] = [238, 196, 200]
export const toHex = ([r, g, b]: readonly [number, number, number]) =>
  '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')

type Face = Pick<Print, 'pos' | 'width' | 'height'> & { owner: string; column: number; negative: boolean }

function atlasFace(prints: Print[], i: number): Face {
  if (i < 3) {
    const print = prints[i]
    return { ...print, owner: print.id, column: i, negative: false }
  }
  const film = prints[3]
  const column = i - 3
  const pos = film.pos.clone().add(new Vector3(0, 0.081 - column * 0.09, 0.001))
  return { owner: film.id, pos, width: 0.082, height: 0.072, column, negative: true }
}

/** Converte o recorte em prova ou negativo e aplica a luz de segurança sem depender de filtros do Canvas. */
function expose(ctx: CanvasRenderingContext2D, image: HTMLImageElement, face: Face & { cropY: number }) {
  const { column, negative, width: w, height: h, cropY } = face
  const side = ctx.canvas.width / 3
  const a = negative ? side / 2 : Math.min(side, (side * w) / h)
  const b = (a * h) / w
  const left = column * side + (side - a) / 2
  const top = negative ? side + 4 : 4
  const factor = Math.max(a / image.width, b / image.height)
  const sw = a / factor
  const sh = b / factor
  const yCrop = (image.height - sh) * cropY
  ctx.drawImage(image, (image.width - sw) / 2, yCrop, sw, sh, left, top, a, b)
  const pixels = ctx.getImageData(left, top, a, b)
  const rgba = pixels.data
  const [sr, sg, sb] = negative ? FILM_SAFELIGHT : PRINT_SAFELIGHT[column]
  for (let i = 0; i < rgba.length; i += 4) {
    const lum = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255
    const tone = negative ? 1 - lum : lum
    rgba[i] = Math.round(tone * sr)
    rgba[i + 1] = Math.round(tone * sg)
    rgba[i + 2] = Math.round(tone * sb)
  }
  ctx.putImageData(pixels, left, top)
  return { left, top, width: a, height: b }
}

// Uma textura e uma geometria para as três ampliações e três negativos independentes.
// O papel, os prendedores, as perfurações e as sombras continuam no modelo.
export function printAtlas(
  prints: Print[],
  images: HTMLImageElement[],
  { gallery, low }: { gallery: GalleryData; low: boolean },
) {
  const side = low ? 256 : 512
  const canvas = document.createElement('canvas')
  canvas.width = side * 3
  canvas.height = side * 1.5
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const positions: number[] = []
  const uv: number[] = []
  const owners: string[] = []
  images.forEach((image, i) => {
    if (!image.naturalWidth) return
    const face = atlasFace(prints, i)
    const { owner, negative, column, pos, width: w, height: h } = face
    const photo = negative ? gallery.negatives[column] : gallery.photos[column]
    const { left, top, width: a, height: b } = expose(ctx, image, { ...face, cropY: photo.cropY ?? 0.5 })
    const { x, y, z } = pos
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      positions.push(x + (u - 0.5) * w, y + (v - 0.5) * h, z)
      uv.push((left + 2 + u * (a - 4)) / canvas.width, 1 - (top + 2 + (1 - v) * (b - 4)) / canvas.height)
    }
    owners.push(owner, owner)
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return { texture, ...atlasGeometry({ positions, uv, owners }, prints) }
}

function atlasGeometry(
  { positions, uv, owners }: { positions: number[]; uv: number[]; owners: string[] },
  prints: Print[],
) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  const all = new Uint16BufferAttribute(
    Uint16Array.from({ length: owners.length * 3 }, (_, i) => i),
    1,
  )
  const without: Record<string, Uint16BufferAttribute> = {}
  for (const p of prints) {
    const indices: number[] = []
    for (let t = 0; t < owners.length; t++) {
      if (owners[t] === p.id) continue
      indices.push(t * 3, t * 3 + 1, t * 3 + 2)
    }
    without[p.id] = new Uint16BufferAttribute(new Uint16Array(indices), 1)
  }
  geometry.setIndex(all)
  return { geometry, all, without }
}
