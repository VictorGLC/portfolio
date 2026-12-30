import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react'
import { Html } from '@react-three/drei/web/Html.js'
import { useFrame, useThree } from '@react-three/fiber'
import type { OrthographicCamera, Vector3 } from 'three'
import type { Size, View } from '../camera/framing'

export type SceneTarget = {
  pos: Vector3
  label: string
  hitArea: Size
  project: (camera: OrthographicCamera) => string
}

type Props<K extends string> = {
  targets: Record<K, SceneTarget>
  keys: readonly K[]
  view: RefObject<View>
  onSelect: (key: K) => void
  onHover?: (key: K | null) => void
}

const OUTLINE_SIZE = { width: 'calc(2 * var(--scene-unit))', height: 'calc(2 * var(--scene-unit))' }
const hitSize = (meters: number) => `max(44px, calc(var(--scene-unit) * ${meters}))`
const ORBIT_SETTLE_MS = 90

function cameraKey(camera: OrthographicCamera) {
  const m = camera.matrixWorld.elements
  return `${m[0].toFixed(4)},${m[1].toFixed(4)},${m[5].toFixed(4)}`
}

/** O Html acompanha a posição e o zoom. As silhuetas só recalculam após a órbita assentar. */
export function SceneTargets<K extends string>({ targets, keys, view, onSelect, onHover }: Props<K>) {
  const camera = useThree((state) => state.camera) as OrthographicCamera
  const syncedPose = useRef('')
  const lastOrbit = useRef({ yaw: view.current.yaw, pitch: view.current.pitch })
  const pendingTimer = useRef<number | null>(null)
  const pathRefs = useRef<Partial<Record<K, SVGPathElement | null>>>({})
  const targetsRef = useRef(targets)
  targetsRef.current = targets

  const initialPaths = useMemo(() => {
    syncedPose.current = cameraKey(camera)
    const out = {} as Record<K, string>
    for (const key of keys) out[key] = targetsRef.current[key].project(camera)
    return out
  }, [camera, keys])

  const updateOutlines = useCallback(() => {
    let mounted = true
    for (const key of keys) {
      const outline = pathRefs.current[key]
      if (!outline) mounted = false
      else outline.setAttribute('d', targetsRef.current[key].project(camera))
    }
    if (mounted) {
      syncedPose.current = cameraKey(camera)
      lastOrbit.current = { yaw: view.current.yaw, pitch: view.current.pitch }
    }
  }, [camera, keys, view])

  useEffect(() => {
    return () => {
      if (pendingTimer.current !== null) window.clearTimeout(pendingTimer.current)
    }
  }, [])

  useFrame(() => {
    const { yaw, pitch } = view.current
    const orbitChanged = lastOrbit.current.yaw !== yaw || lastOrbit.current.pitch !== pitch
    if (!orbitChanged) {
      if (cameraKey(camera) !== syncedPose.current) updateOutlines()
      return
    }
    if (pendingTimer.current !== null) window.clearTimeout(pendingTimer.current)
    pendingTimer.current = window.setTimeout(() => {
      pendingTimer.current = null
      updateOutlines()
    }, ORBIT_SETTLE_MS)
  }, -0.5)

  return keys.map((key) => {
    const { pos, label, hitArea } = targets[key]
    return (
      // A ordem dos alvos mantém o mural acima da margem de toque do CRT em telas estreitas.
      <Html key={key} center position={pos} zIndexRange={[1, 1]}>
        <button
          className={'target ' + key}
          id={key}
          style={{ width: hitSize(hitArea.width), height: hitSize(hitArea.height) }}
          aria-label={label}
          onClick={() => onSelect(key)}
          onPointerEnter={() => onHover?.(key)}
          onPointerLeave={() => onHover?.(null)}
          onFocus={() => onHover?.(key)}
          onBlur={() => onHover?.(null)}
        >
          <svg style={OUTLINE_SIZE} viewBox="-1 -1 2 2" aria-hidden="true">
            <path
              ref={(node) => {
                pathRefs.current[key] = node
              }}
              d={initialPaths[key]}
              fillRule="evenodd"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </button>
      </Html>
    )
  })
}
