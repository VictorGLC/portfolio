import { describe, expect, it } from 'vitest'
import { parseRoute, routePath, sections } from '../../src/app/navigation/routes'
import { constrainPan, fitZoom, overviewZoom } from '../../src/scene/camera/framing'
import { inspectionSize } from '../../src/features/inspection/inspectionGeometry'
import { polaroidDimensions } from '../../src/features/about/muralGeometry'
import { parseMural } from '../../src/content/mural'

describe('Rotas', () => {
  it.each(sections)('preserva a rota $key com barra final', ({ key }) => {
    expect(parseRoute(routePath(key) + '/')).toBe(key)
  })
  it('mantém a sala como destino padrão', () => {
    expect(parseRoute('/unknown')).toBeNull()
    expect(routePath(null)).toBe('/')
  })
})

describe('Câmera ortográfica', () => {
  it('enquadra o eixo mais restritivo', () => {
    expect(overviewZoom({ width: 983, height: 1000 })).toBeCloseTo(200)
    expect(
      fitZoom({ width: 1000, height: 500 }, { width: 2, height: 1 }, { width: 0.8, height: 0.9 }),
    ).toBeCloseTo(400)
  })
  it('respeita a diagonal do piso nas laterais', () => {
    const point = constrainPan(99, 99, 1)
    expect(point.x).toBeCloseTo(0.26)
    expect(point.y).toBeCloseTo(0.1222, 4)
  })
})

describe('Inspeção', () => {
  const viewport = { width: 320, height: 600 }
  const origin = { x: 0, y: 0, width: 50, height: 140, angle: 0 }
  it('reserva espaço para os controles na leitura do currículo', () => {
    expect(inspectionSize('resume', origin, viewport)).toEqual({ compact: true, width: 320, height: 544 })
  })
  it('preserva a proporção da tira em retrato', () => {
    const { width, height } = inspectionSize('film', origin, viewport)
    expect(height).toBeCloseTo(492)
    expect(width / height).toBeCloseTo(50 / 140)
  })
  it.each([0.4, 1, 4 / 3, 3])('mantém proporção %f dentro do papel', (aspect) => {
    const { cardH, cardW, photoH, photoW } = polaroidDimensions(aspect)
    expect(photoW / photoH).toBeCloseTo(aspect)
    expect(cardH - photoH).toBeGreaterThan(cardW - photoW)
  })
})

describe('Mural note', () => {
  const baseNote = {
    id: 'sobre',
    type: 'note',
    position: { x: 0.49, y: 0.72 },
    rotation: -4,
    image: null,
  }
  it('aceita nota com texto corrido', () => {
    const parsed = parseMural([
      {
        ...baseNote,
        content: {
          title: 'Sobre mim',
          text: 'Texto livre de apresentação.',
          links: [{ label: 'GitHub', url: 'https://github.com/VictorGLC' }],
        },
      },
    ])
    expect(parsed[0]?.id).toBe('sobre')
  })
  it('aceita nota com lista de interesses', () => {
    const parsed = parseMural([
      {
        ...baseNote,
        content: {
          title: 'Interesses',
          interests: ['Visão computacional'],
          links: [],
        },
      },
    ])
    expect(parsed).toHaveLength(1)
  })
  it('rejeita nota sem text nem interests', () => {
    expect(() => parseMural([{ ...baseNote, content: { title: 'Vazia', links: [] } }])).toThrow()
  })
})
