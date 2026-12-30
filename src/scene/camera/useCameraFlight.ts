import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, type OrthographicCamera } from 'three'
import { focusMask, overviewZoom, type View } from './framing'
import { pose, type Destination } from './path'
import { probe, recordFrame } from '../rendering/probe'

const FLIGHT_MS = 1050

export type CameraTarget = Destination & {
  wideApproach: boolean
  zoom: number
  maskHalfHeight: number
}

type Flight = {
  from: number
  to: number
  progress: number
  started: number
  previous: number
}

type FlightOptions<K extends string> = {
  current: K | null
  targets: Record<K, CameraTarget>
  initial: K
  view: RefObject<View>
  onReady: (ready: boolean) => void
}

function advance(flight: Flight, now: number) {
  if (!flight.started) flight.started = now
  else probe.ms.push(now - flight.previous)
  flight.previous = now
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const elapsed = reduce ? 1 : Math.min(1, (now - flight.started) / FLIGHT_MS)
  const eased = elapsed * elapsed * (3 - 2 * elapsed)
  flight.progress = elapsed === 1 ? flight.to : MathUtils.lerp(flight.from, flight.to, eased)
  return elapsed === 1
}

function positionCamera(
  camera: OrthographicCamera,
  goal: CameraTarget,
  frame: {
    progress: number
    view: View
    overview: number
  },
) {
  const { progress, view, overview } = frame
  const { eye, target } = pose(progress, goal, goal.wideApproach, view)
  camera.position.copy(eye)
  camera.lookAt(target)
  camera.translateX(view.x * (1 - progress))
  camera.translateY(-view.y * (1 - progress))
  camera.zoom = overview * Math.pow(goal.zoom / overview, progress)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

/** Mantém o alvo na volta e retoma o percurso da posição atual quando interrompido. */
export function useCameraFlight<K extends string>({
  current,
  targets,
  initial,
  view,
  onReady,
}: FlightOptions<K>) {
  const invalidate = useThree((state) => state.invalidate)
  const [at, settle] = useState<K | 'home' | ''>('home')
  const track = useRef({
    key: initial,
    from: 0,
    to: 0,
    progress: 0,
    started: 0,
    previous: 0,
  })

  useLayoutEffect(() => {
    const flight = track.current
    if (current) flight.key = current
    flight.from = flight.progress
    flight.to = current ? 1 : 0
    flight.started = 0
    probe.moving = flight.to !== flight.progress
    if (probe.moving) {
      probe.ms = []
      probe.at = ''
    }
    settle(probe.moving ? '' : (current ?? 'home'))
    invalidate()
  }, [current, invalidate])

  useFrame(({ camera, gl, size }) => {
    const flight = track.current
    if (probe.moving) {
      if (advance(flight, performance.now())) {
        probe.moving = false
        settle(current ?? 'home')
      } else invalidate()
    }

    const goal = targets[flight.key]
    const progress = flight.progress
    const overview = overviewZoom(size) * view.current.scale
    positionCamera(camera as OrthographicCamera, goal, { progress, overview, view: view.current })
    gl.domElement.style.maskImage = focusMask(progress, size.height, goal.zoom * goal.maskHalfHeight)
    if (progress === 0) {
      const layer = gl.domElement.closest<HTMLElement>('.room-view')
      layer?.style.setProperty('--scene-unit', overview + 'px')
    }

    recordFrame(camera as OrthographicCamera, progress, gl.info)
    if (!probe.ready) {
      probe.ready = true
      requestAnimationFrame(() => {
        onReady(true)
        invalidate()
      })
    }
    if (!probe.moving) probe.at = current ?? 'home'
  }, -1)

  return at
}
