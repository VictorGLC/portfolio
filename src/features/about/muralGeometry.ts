import { MathUtils } from 'three'
import type { MuralItem } from '../../content'
import type { Origin } from '../inspection/Inspection'

// Área útil interna da cortiça em metros do mundo (Painel: 1.09×0.731 com molduras de 30/29mm e escala 0.90).
export const CORK_W = (1.09 - 2 * 0.03) * 0.9
export const CORK_H = (0.731 - 2 * 0.029) * 0.9
// Superfície frontal da cortiça fica 23 mm atrás de anchor_about.
const CORK_Z = -0.023

const PHOTO_TARGET_AREA = 0.178 * 0.1335
export const POLAROID_BORDER_SIDE = 0.0115
export const POLAROID_BORDER_BOTTOM = 0.032

export const RESUME_W = 0.21
export const RESUME_H = 0.297

export const NOTE_W = 0.162
export const NOTE_H = 0.198

export const DEFAULT_ASPECT = 4 / 3
const PIN_INSET = { resume: 0.0055, note: 0.008, polaroid: 0.006 }

/** Mantém a área da foto próxima do alvo e reserva uma faixa para a legenda. */
export function polaroidDimensions(aspect: number) {
  const photoW = MathUtils.clamp(Math.sqrt(PHOTO_TARGET_AREA * aspect), 0.11, 0.215)
  const photoH = photoW / aspect
  const cardW = photoW + 2 * POLAROID_BORDER_SIDE
  const cardH = photoH + POLAROID_BORDER_SIDE + POLAROID_BORDER_BOTTOM
  const photoOffsetY = (POLAROID_BORDER_BOTTOM - POLAROID_BORDER_SIDE) / 2
  return { photoW, photoH, cardW, cardH, photoOffsetY }
}

export function itemDimensions(item: MuralItem, aspect = DEFAULT_ASPECT): { w: number; h: number } {
  if (item.type === 'polaroid') {
    const { cardW, cardH } = polaroidDimensions(aspect)
    return { w: cardW, h: cardH }
  }
  if (item.type === 'resume') return { w: RESUME_W, h: RESUME_H }
  return { w: NOTE_W, h: NOTE_H }
}

function itemDepth(index: number) {
  return CORK_Z + 0.0016 + index * 0.0005
}

/** A posição normalizada parte do canto superior esquerdo, enquanto o eixo Y local cresce para cima. */
export function itemPlacement(item: MuralItem, aspect: number, index: number) {
  const x = (item.position.x - 0.5) * CORK_W
  const y = (0.5 - item.position.y) * CORK_H
  const rotation = MathUtils.degToRad(-item.rotation)
  const { h } = itemDimensions(item, aspect)
  const offset = h / 2 - PIN_INSET[item.type]
  return {
    x,
    y,
    z: itemDepth(index),
    rotation,
    pinX: x - Math.sin(rotation) * offset,
    pinY: y + Math.cos(rotation) * offset,
  }
}

/** O alvo e a ampliação usam a mesma projeção ortográfica em pixels CSS. */
export function projectedItem(item: MuralItem, aspect: number, zoom: number): Origin {
  const { w, h } = itemDimensions(item, aspect)
  return {
    x: (item.position.x - 0.5) * CORK_W * zoom,
    y: (item.position.y - 0.5) * CORK_H * zoom,
    width: w * zoom,
    height: h * zoom,
    angle: item.rotation,
  }
}

/** Converte a projeção frontal para a orientação de anchor_about no Blender. */
export function targetPosition(
  anchor: { x: number; y: number; z: number },
  index: number,
  projection: Origin,
  zoom: number,
): [number, number, number] {
  return [anchor.x + itemDepth(index), anchor.y - projection.y / zoom, anchor.z - projection.x / zoom]
}
