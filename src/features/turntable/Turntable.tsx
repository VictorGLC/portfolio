import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, MathUtils, Vector3, type Object3D } from 'three'
import type { View } from '../../scene/camera/framing'
import { SceneTargets } from '../../scene/interaction/SceneTargets'
import { silhouette } from '../../scene/interaction/silhouette'
import { createArmShadow } from './armShadow'
import { bindTonearm, type DeckPoseOptions } from './tonearm'
import { createVinylAudio, SONGS, type Song } from './vinylAudio'

const KEYS = ['records', 'turntable'] as const
type TargetKey = (typeof KEYS)[number]

const DURATION_MS = 1250
const CONTACT_AT = 0.92
const CUE_APEX = 0.7
const PLATTER_RAD_PER_MS = ((33 + 1 / 3) / 60000) * Math.PI * 2
const SPIN_RAMP_MS = 380
const TWO_PI = Math.PI * 2

const DECK_ORIGIN = new Vector3(1.092, 0.605, -1.235)
const DECK_BOX = new Box3(new Vector3(0.82, 0.528, -1.439), new Vector3(1.364, 0.68, -1.031))
const RECORDS_ORIGIN = new Vector3(1.092, 0.235, -1.14)
const RECORDS_BOX = new Box3(new Vector3(0.75, 0.08, -1.4), new Vector3(1.43, 0.44, -1.01))
// Preenche as frestas entre grupos de capas e recorta pelo tampo e lateral direita da estante.
const RECORDS_CORE = [new Box3(new Vector3(0.774, 0.09, -1.35), new Vector3(1.41, 0.401, -1.055))]
const RACK_TOP = new Box3(new Vector3(0.7, 0.48, -1.5), new Vector3(1.48, 0.55, -0.95))
const RACK_RIGHT = new Box3(new Vector3(1.418, 0.06, -1.49), new Vector3(1.46, 0.51, -0.98))

type Props = {
  onSongChange: (song: Song | null) => void
  scene: Object3D
  home: boolean
  view: RefObject<View>
  onHover: (key: TargetKey | null) => void
}

type ArmMotion = {
  progress: number
  from: number
  goal: number
  started: number
  lastTick: number
  spin: number
  speed: number
  groove: number
  cueing: boolean
  onVinyl: boolean
}

function prefersReducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

function stepToward(from: number, goal: number, elapsed: number) {
  return goal >= from ? Math.min(goal, from + elapsed) : Math.max(goal, from - elapsed)
}

function stepPlatter(arm: ArmMotion, dt: number, trackRatio: number, active: boolean) {
  if (prefersReducedMotion()) {
    arm.speed = 0
    arm.groove = active ? trackRatio : 0
    return
  }
  const accel = dt / SPIN_RAMP_MS
  arm.speed = active ? Math.min(1, arm.speed + accel) : Math.max(0, arm.speed - accel)
  arm.spin = (arm.spin + dt * PLATTER_RAD_PER_MS * arm.speed) % TWO_PI
  const goalGroove = arm.onVinyl && !arm.cueing ? trackRatio : 0
  arm.groove = MathUtils.lerp(arm.groove, goalGroove, Math.min(1, dt / 180))
}

function advanceArmProgress(arm: ArmMotion, now: number) {
  const elapsed = (now - arm.started) / DURATION_MS
  arm.progress = stepToward(arm.from, arm.goal, elapsed)
  if (arm.cueing && arm.progress === CUE_APEX) {
    arm.cueing = false
    arm.from = CUE_APEX
    arm.goal = 1
    arm.started = now
  }
  if (!arm.cueing && arm.goal === 1 && !arm.onVinyl && arm.progress >= CONTACT_AT) {
    arm.onVinyl = true
    return true
  }
  return false
}

function advanceDeck(arm: ArmMotion, now: number, trackRatio: number) {
  const dt = Math.min(64, Math.max(0, arm.lastTick ? now - arm.lastTick : 0))
  arm.lastTick = now
  const justLanded = advanceArmProgress(arm, now)
  const active = arm.goal > 0 || arm.cueing
  stepPlatter(arm, dt, trackRatio, active)
  const spinning = !prefersReducedMotion() && (active || arm.speed > 0)
  return { justLanded, moving: arm.progress !== arm.goal || arm.cueing || spinning }
}

function startToggle(
  arm: ArmMotion,
  next: number,
  audio: ReturnType<typeof createVinylAudio>,
  move: (p: number, opts?: DeckPoseOptions) => void,
) {
  const now = performance.now()
  if (next) audio.unlock()
  arm.cueing = false
  arm.from = arm.progress
  arm.goal = next
  arm.started = now
  arm.lastTick = now
  if (!next && arm.onVinyl) {
    arm.onVinyl = false
    audio.lift()
  }
  if (!prefersReducedMotion()) return
  arm.progress = next
  arm.speed = 0
  move(next, { groove: arm.groove, spin: arm.spin })
  if (next) {
    arm.onVinyl = true
    audio.land()
  }
}

function startDiscChange(
  arm: ArmMotion,
  audio: ReturnType<typeof createVinylAudio>,
  move: (p: number, opts?: DeckPoseOptions) => void,
) {
  const now = performance.now()
  audio.queueNextTrack()
  audio.unlock()
  arm.lastTick = now
  if (prefersReducedMotion()) {
    arm.cueing = false
    arm.from = 1
    arm.goal = 1
    arm.progress = 1
    arm.groove = 0
    move(1, { groove: 0, spin: arm.spin })
    if (arm.onVinyl) audio.crossfadeToQueued()
    else {
      arm.onVinyl = true
      audio.land()
    }
    return
  }
  if (arm.progress > CUE_APEX) {
    if (arm.onVinyl) {
      arm.onVinyl = false
      audio.lift()
    }
    arm.cueing = true
    arm.from = arm.progress
    arm.goal = CUE_APEX
  } else {
    arm.cueing = false
    arm.from = arm.progress
    arm.goal = 1
  }
  arm.started = now
}

function useTurntableDeck(scene: Object3D, onSongChange: Props['onSongChange']) {
  const armPose = useMemo(() => bindTonearm(scene), [scene])
  const shadow = useMemo(createArmShadow, [])
  const invalidate = useThree((state) => state.invalidate)
  const [lowered, setLowered] = useState(false)
  const motion = useRef<ArmMotion>({
    progress: 0,
    from: 0,
    goal: 0,
    started: 0,
    lastTick: 0,
    spin: 0,
    speed: 0,
    groove: 0,
    cueing: false,
    onVinyl: false,
  })

  const move = (progress: number, opts?: DeckPoseOptions) => shadow.rotate(armPose?.(progress, opts) ?? 0)
  const changeDiscRef = useRef<() => void>(() => {})
  const audio = useMemo(
    () =>
      createVinylAudio({
        onTrackEnd: () => changeDiscRef.current(),
        onPlaying: (index) => onSongChange(index === null ? null : SONGS[index]),
      }),
    [onSongChange],
  )

  function changeDisc() {
    startDiscChange(motion.current, audio, move)
    setLowered(true)
    invalidate()
  }
  changeDiscRef.current = changeDisc

  function toggle() {
    const next = lowered ? 0 : 1
    startToggle(motion.current, next, audio, move)
    setLowered(Boolean(next))
    invalidate()
  }

  useLayoutEffect(
    () => () => {
      armPose?.(0, { groove: 0, spin: 0 })
      shadow.dispose()
      audio.dispose()
    },
    [armPose, shadow, audio],
  )

  useFrame(() => {
    const arm = motion.current
    const active = arm.goal > 0 || arm.cueing
    const spinning = !prefersReducedMotion() && (active || arm.speed > 0)
    if (arm.progress === arm.goal && !arm.cueing && !spinning) return
    const { justLanded, moving } = advanceDeck(arm, performance.now(), audio.trackProgress())
    move(arm.progress, { groove: arm.groove, spin: arm.spin })
    if (justLanded) audio.land()
    if (moving) invalidate()
  })

  return { available: Boolean(armPose), lowered, toggle, changeDisc, shadow }
}

function inside(box: Box3) {
  return (a: Vector3, b: Vector3, c: Vector3) =>
    box.containsPoint(a) && box.containsPoint(b) && box.containsPoint(c)
}

function inRackOccluder(a: Vector3, b: Vector3, c: Vector3) {
  return (
    (RACK_TOP.containsPoint(a) && RACK_TOP.containsPoint(b) && RACK_TOP.containsPoint(c)) ||
    (RACK_RIGHT.containsPoint(a) && RACK_RIGHT.containsPoint(b) && RACK_RIGHT.containsPoint(c))
  )
}

export function Turntable({ scene, home, view, onHover, onSongChange }: Props) {
  const { available, lowered, toggle, changeDisc, shadow } = useTurntableDeck(scene, onSongChange)
  const projectDeck = useMemo(
    () => silhouette(scene, 'Bake_equipamentos', DECK_ORIGIN, inside(DECK_BOX)),
    [scene],
  )
  const projectRecords = useMemo(
    () =>
      silhouette(scene, 'Bake_equipamentos', RECORDS_ORIGIN, inside(RECORDS_BOX), {
        fillBoxes: RECORDS_CORE,
        occlude: { material: 'Bake_arquitetura', filter: inRackOccluder },
      }),
    [scene],
  )
  if (!available) return null

  const targets = {
    records: {
      pos: RECORDS_ORIGIN,
      hitArea: { width: 0.48, height: 0.24 },
      label: 'Discos — trocar música',
      project: projectRecords,
    },
    turntable: {
      pos: DECK_ORIGIN,
      hitArea: { width: 0.48, height: 0.28 },
      label: 'Toca-discos — agulha no vinil',
      pressed: lowered,
      project: projectDeck,
    },
  }

  return (
    <>
      <primitive object={shadow.mesh} />
      {home && (
        <SceneTargets
          targets={targets}
          keys={KEYS}
          view={view}
          onSelect={(key) => (key === 'turntable' ? toggle() : changeDisc())}
          onHover={onHover}
        />
      )}
    </>
  )
}
