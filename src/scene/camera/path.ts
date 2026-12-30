import { MathUtils, Vector3 } from 'three'

const ROOM_CENTER = new Vector3(0, 1.03, 0)
const INITIAL_RADIUS = 8
const INITIAL_ELEVATION = Math.asin(1 / Math.sqrt(3))

export type Destination = { pos: Vector3; angle: number }

/** Interpola o alvo e aproxima a câmera até a normal da superfície. */
export function pose(
  progress: number,
  goal: Destination,
  wideApproach: boolean,
  orbit = { yaw: 0, pitch: 0 },
) {
  const target = ROOM_CENTER.clone().lerp(goal.pos, progress)
  // A curva mais aberta antecipa o giro para evitar obstáculos laterais.
  const turn = wideApproach ? progress * (2 - progress) : progress
  const angle = MathUtils.lerp(Math.PI / 4 + orbit.yaw, goal.angle, turn)
  const elevation = (INITIAL_ELEVATION + orbit.pitch) * (1 - progress)
  const radius = INITIAL_RADIUS * Math.pow(wideApproach ? 0.23 : 0.108, progress)
  const eye = new Vector3().setFromSphericalCoords(radius, Math.PI / 2 - elevation, angle).add(target)
  return { eye, target }
}
