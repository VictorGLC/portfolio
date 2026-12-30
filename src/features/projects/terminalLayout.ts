import type { Project } from '../../content'

export const glassWidth = 0.3926
export const glassHeight = 0.2954

// A lista e as ações são as mesmas para o desenho no vidro e os controles semânticos.
export type Action = { id: string; label: string; href?: string; run?: () => void }
export type TerminalView = {
  heading: string
  project?: Project
  index: number
  count: number
  rows: Action[]
  footer: Action[]
}

export type Hit = { id: string; x: number; y: number; w: number; h: number }
export type Layout = {
  scroll: number
  hits: Hit[]
  bottom: number
  top: number
  maxScroll: number
  font: number
}

/** Tamanho projetado em pixels CSS, independente da resolução real da textura. */
export function terminalSize(zoom: number) {
  return {
    width: Math.max(245, Math.round(zoom * glassWidth)),
    height: Math.max(184, Math.round(zoom * glassHeight)),
  }
}

export function terminalMetrics({ width: w, height: h }: ReturnType<typeof terminalSize>) {
  const font = Math.max(15, Math.min(29, Math.round(w / 32)))
  const line = Math.round(font * 1.35)
  const pad = Math.round(w * 0.069)
  const top = Math.round(h * 0.086)
  const margin = Math.max(10, Math.round(h * 0.045))
  const footH = Math.max(44, line + 10)
  const bottom = h - margin - footH
  const first = top + line + Math.round(line * 0.53)
  const usable = w - pad * 2
  return { w, h, font, line, pad, top, footH, bottom, first, usable }
}

/** Limita as ações ao recorte visível da lista e mantém o rodapé fixo. */
export function actionAt(layout: Layout, { x, y }: { x: number; y: number }) {
  return (
    layout.hits.find((hit) => {
      const bottom = hit.y >= layout.bottom ? hit.y + hit.h : Math.min(hit.y + hit.h, layout.bottom)
      return x >= hit.x && x < hit.x + hit.w && y >= Math.max(layout.top, hit.y) && y < bottom
    })?.id ?? ''
  )
}

/** Uma linha mais alta que a janela começa pelo topo ao receber foco. */
export function terminalScroll(
  scroll: number,
  { contentHeight, visibleHeight }: { contentHeight: number; visibleHeight: number },
  selected?: Hit,
) {
  const maxScroll = Math.max(0, contentHeight - visibleHeight)
  if (selected) {
    if (selected.y < scroll) scroll = selected.y
    else if (selected.y + selected.h > scroll + visibleHeight)
      scroll = Math.min(selected.y, selected.y + selected.h - visibleHeight)
  }
  return { maxScroll, scroll: Math.max(0, Math.min(maxScroll, scroll)) }
}
