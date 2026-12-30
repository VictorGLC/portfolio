import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { MathUtils } from 'three'
import { constrainPan, overviewZoom, type View } from '../camera/framing'
import { bindGestures } from './pointerGestures'

const HOME: View = { x: 0, y: 0, scale: 1, yaw: 0, pitch: 0 }
const MAX_SCALE = 4
export const ZOOM_STEP = 1.35

function sameView(a: View, b: View) {
  return a.scale === b.scale && a.x === b.x && a.y === b.y && a.yaw === b.yaw && a.pitch === b.pitch
}

function rotateView({ yaw, pitch }: View, dx: number, dy: number) {
  const degree = Math.PI / 180
  return {
    yaw: MathUtils.clamp(yaw - dx, -31 * degree, 31 * degree),
    pitch: MathUtils.clamp(pitch + dy, -15 * degree, 17 * degree),
  }
}

function zoomView({ x, y, scale }: View, factor: number) {
  const next = MathUtils.clamp(scale * factor, 1, MAX_SCALE)
  return next === 1 ? { x: 0, y: 0, scale: 1 } : constrainPan(x, y, next)
}

const DIRECTIONS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function keyboardChange(view: View, event: KeyboardEvent, pan: boolean) {
  const key = event.key
  if (key === '+' || key === '=') return zoomView(view, ZOOM_STEP)
  if (key === '-') return zoomView(view, 1 / ZOOM_STEP)
  if (key === '0' || key === 'Escape') return HOME
  if (!Object.hasOwn(DIRECTIONS, key)) return
  const [dx, dy] = DIRECTIONS[key]
  if (!pan && !event.shiftKey) {
    const angle = Math.PI / 36
    return rotateView(view, -dx * angle, -dy * angle)
  }
  const step = 0.22 / view.scale
  return constrainPan(view.x + dx * step, view.y + dy * step, view.scale)
}

/** A vista vive fora do estado React. Cada gesto invalida apenas o próximo quadro. */
export function useExploration(enabled: boolean) {
  const surface = useRef<HTMLDivElement>(null)
  const redraw = useRef<() => void>(() => {})
  const view = useRef(HOME)
  const [changed, setChanged] = useState(false)
  const [pan, setPan] = useState(false)

  const apply = useCallback((change: Partial<View>) => {
    const next = { ...view.current, ...change }
    if (sameView(view.current, next)) return
    view.current = next
    setChanged(!sameView(next, HOME))
    redraw.current()
  }, [])

  useLayoutEffect(() => {
    const el = surface.current
    if (!el || !enabled) return
    const unbind = bindGestures(el, pan, {
      turn: (dx, dy) => apply(rotateView(view.current, dx, dy)),
      move(from, to, factor) {
        const box = el.getBoundingClientRect()
        const unit = overviewZoom(box)
        if (!unit) return
        const prev = view.current
        const scale = MathUtils.clamp(prev.scale * factor, 1, MAX_SCALE)
        if (scale === 1 && factor < 1) return apply({ x: 0, y: 0, scale: 1 })
        // O ponto sob o cursor ou o centro da pinça acompanha o gesto.
        const x = prev.x + (from.x - box.x - box.width / 2) / (unit * prev.scale)
        const y = prev.y + (from.y - box.y - box.height / 2) / (unit * prev.scale)
        apply(
          constrainPan(
            x - (to.x - box.x - box.width / 2) / (unit * scale),
            y - (to.y - box.y - box.height / 2) / (unit * scale),
            scale,
          ),
        )
      },
    })

    function keyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('[aria-expanded="true"]'))
        return
      const change = keyboardChange(view.current, event, pan)
      if (!change) return
      apply(change)
      event.preventDefault()
    }

    window.addEventListener('keydown', keyDown)
    return () => {
      unbind()
      window.removeEventListener('keydown', keyDown)
    }
  }, [enabled, pan, apply])

  function reset() {
    apply(HOME)
    setPan(false)
  }

  return {
    surface,
    view,
    redraw,
    changed,
    pan,
    reset,
    togglePan: () => setPan((value) => !value),
    adjust: (factor: number) => apply(zoomView(view.current, factor)),
  }
}
