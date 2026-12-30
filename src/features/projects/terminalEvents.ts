import type { Layout, TerminalView } from './terminalLayout'

type Input = {
  canvas: HTMLCanvasElement
  height: number
  view: TerminalView
  region: HTMLDivElement
  point: (e: MouseEvent) => { x: number; y: number } | undefined
  hit: (e: MouseEvent) => string
  activate: (id: string) => void
  step: (id: string) => void
  moveScroll: (amount: number) => void
  mark: (id: string, reveal?: boolean) => void
  getLayout: () => Layout
  onExit: () => void
}

function bindPointer({ canvas, point, hit, mark, activate, moveScroll, getLayout, height, onExit }: Input) {
  let gesture: { id: number; start: number; last: number; item: string; moved: boolean } | null = null
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || !point(e)) return
    canvas.setPointerCapture(e.pointerId)
    gesture = { id: e.pointerId, start: e.clientY, last: e.clientY, item: hit(e), moved: false }
  }
  function move(e: PointerEvent) {
    if (gesture && gesture.id === e.pointerId) {
      const tolerance = e.pointerType === 'touch' ? 12 : 5
      if (Math.abs(e.clientY - gesture.start) > tolerance) gesture.moved = true
      if (gesture.moved) {
        moveScroll(gesture.last - e.clientY)
        gesture.last = e.clientY
      }
    } else if (e.pointerType === 'mouse') {
      const id = hit(e)
      canvas.style.cursor = id ? 'pointer' : ''
      mark(id)
    }
  }
  function end(e: PointerEvent) {
    if (!gesture || gesture.id !== e.pointerId) return
    const { item, moved } = gesture
    gesture = null
    // Após uma rolagem, alguns navegadores omitem o click do próximo toque.
    if (!moved && e.type === 'pointerup' && item && (e.pointerType === 'touch' || item === hit(e)))
      activate(item)
  }
  function wheel(e: WheelEvent) {
    if (e.ctrlKey || !point(e)) return
    e.preventDefault()
    moveScroll(e.deltaY * (e.deltaMode === 1 ? getLayout().font : e.deltaMode === 2 ? height : 1))
  }
  function leave() {
    canvas.style.cursor = ''
    mark('')
  }
  const stage = canvas.closest('.stage') ?? canvas
  function outside(e: Event) {
    if (!(e instanceof MouseEvent) || (e.target !== canvas && e.target !== stage)) return
    if (!point(e)) onExit()
  }
  stage.addEventListener('click', outside)
  const previousTouchAction = canvas.style.touchAction
  canvas.style.touchAction = 'none'
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('wheel', wheel, { passive: false })
  return () => {
    stage.removeEventListener('click', outside)
    canvas.style.touchAction = previousTouchAction
    canvas.style.cursor = ''
    canvas.removeEventListener('pointerdown', down)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', end)
    canvas.removeEventListener('pointercancel', end)
    canvas.removeEventListener('pointerleave', leave)
    canvas.removeEventListener('wheel', wheel)
  }
}

function keyboardScroll(key: string, font: number, height: number) {
  switch (key) {
    case 'Home':
      return -Infinity
    case 'End':
      return Infinity
    case 'PageUp':
      return -height * 0.47
    case 'PageDown':
      return height * 0.47
    case 'ArrowUp':
      return -font * 1.4
    case 'ArrowDown':
      return font * 1.4
    default:
      return undefined
  }
}

function ignoreKey(e: KeyboardEvent) {
  return e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[aria-expanded="true"]')
}

/** O Html do Drei atualiza os controles em outra raiz React. O foco aguarda o próximo quadro. */
function bindKeyboard({ view, region, mark, moveScroll, step, getLayout, height }: Input) {
  const article = region.querySelector('article')!
  const byId = (id: string) => region.querySelector<HTMLElement>('[data-action="' + id + '"]')
  const focusFrame = requestAnimationFrame(() => {
    const target = view.project ? article : byId(view.rows[view.index].id)
    target?.focus({ preventScroll: true })
  })
  function onFocus(e: FocusEvent) {
    const el = e.target as HTMLElement
    if (el.dataset.action) mark(el.dataset.action, true)
  }
  const navigation = ['ArrowLeft', 'ArrowRight']
  if (!view.project) navigation.push('ArrowUp', 'ArrowDown')
  function keys(e: KeyboardEvent) {
    if (ignoreKey(e)) return
    if (navigation.includes(e.key)) {
      if (view.count > 1) step(['ArrowUp', 'ArrowLeft'].includes(e.key) ? 'prev' : 'next')
    } else if (e.key === 'Enter' && document.activeElement === article && view.rows.length) {
      byId(view.rows[0].id)?.focus({ preventScroll: true })
    } else {
      const distance = keyboardScroll(e.key, getLayout().font, height)
      if (distance === undefined) return
      moveScroll(distance)
    }
    e.preventDefault()
  }
  region.addEventListener('focusin', onFocus)
  window.addEventListener('keydown', keys)
  return () => {
    cancelAnimationFrame(focusFrame)
    region.removeEventListener('focusin', onFocus)
    window.removeEventListener('keydown', keys)
  }
}

export function bindTerminalEvents(input: Input) {
  const releasePointer = bindPointer(input)
  const releaseKeyboard = bindKeyboard(input)
  return () => {
    releasePointer()
    releaseKeyboard()
  }
}
