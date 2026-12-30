import { MathUtils } from 'three'

type Point = { x: number; y: number }
type Motion = {
  turn: (dx: number, dy: number) => void
  move: (from: Point, to: Point, factor: number) => void
}

const DRAG_THRESHOLD = 5

function gesture(points: Map<number, Point>) {
  const [a, b] = points.values()
  if (!b) return { ...a, distance: 0 }
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  }
}

/** Registra arraste, pinça e rolagem somente durante a exploração da sala. */
export function bindGestures(el: HTMLElement, pan: boolean, { turn, move }: Motion) {
  const points = new Map<number, Point>()
  let dragged = false

  function down(e: PointerEvent) {
    if (e.button !== 0 || points.size >= 2) return
    if (!points.size) dragged = false
    points.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (points.size === 2) dragged = true
  }
  function drag(e: PointerEvent) {
    const previous = points.get(e.pointerId)
    if (!previous) return
    if (!dragged && Math.hypot(e.clientX - previous.x, e.clientY - previous.y) < DRAG_THRESHOLD) return
    dragged = true
    el.dataset.dragging = 'true'
    const before = gesture(points)
    points.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const after = gesture(points)
    if (points.size === 1 && !pan && !e.shiftKey) {
      const span = Math.min(el.clientWidth, el.clientHeight)
      if (span) turn(((after.x - before.x) * 1.8) / span, ((after.y - before.y) * 1.1) / span)
    } else {
      move(before, after, before.distance > 4 ? after.distance / before.distance : 1)
    }
  }
  function end(e: PointerEvent) {
    points.delete(e.pointerId)
    if (!points.size) delete el.dataset.dragging
  }
  // Evitar que o navegador interprete a inércia de um arraste rápido como
  // rolagem e consuma o toque seguinte em um botão da cena.
  function touchMove(e: TouchEvent) {
    if (dragged && e.cancelable) e.preventDefault()
  }
  function click(e: MouseEvent) {
    // O arraste iniciado sobre um alvo não deve ativá-lo.
    if (dragged && e.detail > 0) {
      e.preventDefault()
      e.stopPropagation()
    }
  }
  function wheel(e: WheelEvent) {
    if (e.ctrlKey && !e.deltaY) return
    e.preventDefault()
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1)
    const cursor = { x: e.clientX, y: e.clientY }
    move(cursor, cursor, Math.exp(-MathUtils.clamp(delta * (e.ctrlKey ? 0.009 : 0.0018), -0.5, 0.5)))
  }
  function clear() {
    points.clear()
    delete el.dataset.dragging
  }

  el.addEventListener('pointerdown', down, true)
  el.addEventListener('click', click, true)
  el.addEventListener('touchmove', touchMove, { passive: false })
  el.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('pointermove', drag)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  window.addEventListener('blur', clear)
  return () => {
    clear()
    el.removeEventListener('pointerdown', down, true)
    el.removeEventListener('click', click, true)
    el.removeEventListener('touchmove', touchMove)
    el.removeEventListener('wheel', wheel)
    window.removeEventListener('pointermove', drag)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    window.removeEventListener('blur', clear)
  }
}
