import { MathUtils } from 'three'

export type Size = { width: number; height: number }
export type View = { x: number; y: number; scale: number; yaw: number; pitch: number }

const ROOM_SPAN = 4.915
const FULL_VIEW = { width: 1, height: 1 }

/** Pixels por metro na projeção ortográfica da sala. */
export function overviewZoom({ width, height }: Size) {
  return Math.min(width, height) / ROOM_SPAN
}

export function fitZoom(viewport: Size, subject: Size, coverage = FULL_VIEW) {
  return Math.min(
    (viewport.width * coverage.width) / subject.width,
    (viewport.height * coverage.height) / subject.height,
  )
}

/** As diagonais das paredes e do piso encurtam o curso vertical junto às laterais. */
export function constrainPan(x: number, y: number, scale: number) {
  const detail = 1 - 1 / scale
  const reach = 0.26 + 2.22 * detail
  const horizontal = MathUtils.clamp(x, -reach, reach)
  const slope = Math.abs(horizontal) * 0.53
  const top = 0.26 + 1.91 * detail - slope
  const bottom = 0.26 + 1.59 * detail - slope
  return { x: horizontal, y: MathUtils.clamp(y, -top, bottom), scale }
}

export function focusMask(progress: number, height: number, halfHeight: number) {
  const focus = MathUtils.smoothstep(progress, 0.68, 1)
  if (height <= 2.35 * halfHeight || !focus) return 'none'
  const band = halfHeight + (1 - focus) * height
  const edge = band + 0.22 * halfHeight
  return `linear-gradient(transparent calc(50% - ${edge}px),black calc(50% - ${band}px),black calc(50% + ${band}px),transparent calc(50% + ${edge}px))`
}
