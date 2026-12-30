import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useThree } from '@react-three/fiber'
import { Raycaster, Vector2, type Mesh, type CanvasTexture, type Camera } from 'three'
import { actionAt, terminalSize, type Layout, type TerminalView } from './terminalLayout'
import { drawTerminal } from './paintTerminal'
import { bindTerminalEvents } from './terminalEvents'

type Screen = { screen: RefObject<Mesh | null>; camera: Camera; canvas: HTMLCanvasElement }
type Surface = { texture: CanvasTexture; zoom: number; view: TerminalView; invalidate: () => void }
type Session = { page: string; scroll: number; hovered: string }
type Controls = { active: boolean; controls: HTMLDivElement | null; onExit: () => void }

/** Converte as UVs da superfície curva para pixels CSS medidos a partir do canto superior esquerdo. */
function screenPoint({ canvas, camera, screen }: Screen, { width, height }: ReturnType<typeof terminalSize>) {
  const ray = new Raycaster()
  const mouse = new Vector2()
  return function point(e: MouseEvent) {
    const r = canvas.getBoundingClientRect()
    mouse.set((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height)
    ray.setFromCamera(mouse, camera)
    const uv = ray.intersectObject(screen.current!, false)[0]?.uv
    if (uv) return { x: uv.x * width, y: (1 - uv.y) * height }
  }
}

/** Invalida somente quando a textura é redesenhada e mantém a rolagem até a troca de página. */
function terminalSurface({ texture, zoom, view, invalidate }: Surface, session: Session) {
  const size = terminalSize(zoom)
  const page = view.project?.id ?? ''
  if (session.page !== page) {
    session.page = page
    session.scroll = 0
    session.hovered = ''
  }
  const selected = view.project ? '' : view.rows[view.index].id
  let layout: Layout
  function redraw(reveal = false) {
    layout = drawTerminal(texture.image, view, {
      ...size,
      scroll: session.scroll,
      active: session.hovered || selected,
      reveal,
    })
    session.scroll = layout.scroll
    texture.needsUpdate = true
    invalidate()
  }
  function mark(id: string, reveal = false) {
    if (id === session.hovered && !reveal) return
    session.hovered = id
    redraw(reveal)
  }
  function moveScroll(amount: number) {
    const next = Math.min(layout.maxScroll, Math.max(0, session.scroll + amount))
    if (next === session.scroll) return
    session.scroll = next
    session.hovered = ''
    redraw()
  }
  redraw(!view.project && !session.hovered)
  return { size, mark, moveScroll, getLayout: () => layout }
}

type Input = Surface & Screen & { region: HTMLDivElement; onExit: () => void }
function connectControls(input: Input, surface: ReturnType<typeof terminalSurface>, session: Session) {
  const { view, region } = input
  const { getLayout, mark, moveScroll, size } = surface
  const byId = (id: string) => region.querySelector<HTMLElement>('[data-action="' + id + '"]')
  const actions = [...view.rows, ...view.footer]
  const point = screenPoint(input, size)
  function hit(event: MouseEvent) {
    const position = point(event)
    return position ? actionAt(getLayout(), position) : ''
  }
  function activate(id: string) {
    const action = actions.find((a) => a.id === id)
    if (action?.href) byId(id)?.click()
    else action?.run?.()
  }
  function step(id: string) {
    session.hovered = ''
    activate(id)
  }
  return bindTerminalEvents({
    ...input,
    step,
    height: size.height,
    point,
    hit,
    activate,
    moveScroll,
    mark,
    getLayout,
  })
}

export function useTerminal({
  texture,
  zoom,
  view,
  active,
  controls,
  onExit,
  screen,
}: Omit<Surface, 'invalidate'> & Controls & Pick<Screen, 'screen'>) {
  const { gl, camera, invalidate } = useThree()
  const session = useRef<Session>({ scroll: 0, page: '', hovered: '' })
  useLayoutEffect(() => {
    if (!active) {
      session.current.scroll = 0
      session.current.hovered = ''
    }
    const state = { texture, zoom, view, invalidate }
    const surface = terminalSurface(state, session.current)
    if (!active || !controls) return
    return connectControls(
      { ...state, region: controls, canvas: gl.domElement, camera, screen, onExit },
      surface,
      session.current,
    )
  }, [active, camera, controls, gl, invalidate, texture, view, zoom, onExit, screen])
}
