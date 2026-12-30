import { describe, expect, it } from 'vitest'
import { actionAt, terminalScroll, terminalSize } from '../../src/features/projects/terminalLayout'

describe('Tela do CRT', () => {
  it('reserva o tamanho mínimo em telas estreitas', () => {
    expect(terminalSize(100)).toEqual({ width: 245, height: 184 })
  })
  it('limita a rolagem e alinha linhas muito altas pelo topo', () => {
    const sizes = { contentHeight: 300, visibleHeight: 80 }
    expect(terminalScroll(Infinity, sizes).scroll).toBe(220)
    expect(terminalScroll(-10, sizes).scroll).toBe(0)
    expect(terminalScroll(0, sizes, { id: 'project', y: 30, x: 0, h: 90, w: 150 }).scroll).toBe(30)
  })
  it('uma linha recortada não intercepta o rodapé', () => {
    const layout = {
      top: 20,
      bottom: 100,
      font: 14,
      scroll: 0,
      maxScroll: 200,
      hits: [
        { id: 'row', x: 0, y: 80, w: 140, h: 40 },
        { id: 'open', x: 0, y: 100, w: 140, h: 44 },
      ],
    }
    expect(actionAt(layout, { x: 10, y: 99 })).toBe('row')
    expect(actionAt(layout, { x: 10, y: 100 })).toBe('open')
    expect(actionAt(layout, { x: 140, y: 101 })).toBe('')
  })
})
