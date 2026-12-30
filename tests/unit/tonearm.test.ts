import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { bindTonearm } from '../../src/features/turntable/tonearm'
import {
  createVinylAudio,
  DEFAULT_VOLUME,
  FADE_IN_MS,
  FADE_OUT_MS,
  type AudioElementLike,
} from '../../src/features/turntable/vinylAudio'

function createFakeAudio() {
  const listeners = new Set<() => void>()
  const state: AudioElementLike & { emitEnded: () => void; playCalls: number } = {
    src: '',
    preload: 'auto',
    volume: 1,
    currentTime: 0,
    paused: true,
    playCalls: 0,
    play() {
      this.paused = false
      this.playCalls += 1
      return Promise.resolve()
    },
    pause() {
      this.paused = true
    },
    addEventListener(_type, listener) {
      listeners.add(listener)
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener)
    },
    emitEnded() {
      for (const listener of listeners) listener()
    },
  }
  return state
}

it('ergue a cápsula, percorre os sulcos durante a faixa, gira o vinil e restaura o repouso', () => {
  const equipment = new Mesh(new BufferGeometry())
  equipment.name = 'equipamentos'
  const cartridge = [1.251, 0.63, -1.114]
  const arm = [1.281, 0.666, -1.181]
  const pivot = [1.28, 0.655, -1.367]
  const spindle = [1.045, 0.635, -1.235]
  const groove = [1.145, 0.634, -1.235]
  const platterRim = [1.217, 0.625, -1.235]
  const positions = new Float32BufferAttribute(
    [...cartridge, ...arm, ...pivot, ...spindle, ...groove, ...platterRim],
    3,
  )
  equipment.geometry.setAttribute('position', positions)
  const rest = positions.array.slice()
  const move = bindTonearm(equipment)!

  move(0.45)
  expect(positions.getY(0)).toBeGreaterThan(0.65)
  expect(positions.getX(1)).toBeLessThan(rest[3])

  // Pouso no sulco externo (início da faixa)
  move(1, { groove: 0, spin: 0 })
  const outerTip = new Vector3().fromBufferAttribute(positions, 0)
  const outerRadius = Math.hypot(outerTip.x - spindle[0], outerTip.z - spindle[2])
  expect(outerRadius).toBeGreaterThan(0.12)
  expect(outerRadius).toBeLessThan(0.15)
  expect(outerTip.y).toBeGreaterThan(spindle[1])
  expect(outerTip.y).toBeLessThan(0.638)

  // Fim da faixa: agulha avança até o sulco interno sem invadir o selo (r = 0.044)
  move(1, { groove: 1, spin: Math.PI / 2 })
  const innerTip = new Vector3().fromBufferAttribute(positions, 0)
  const innerRadius = Math.hypot(innerTip.x - spindle[0], innerTip.z - spindle[2])
  expect(innerRadius).toBeGreaterThan(0.055)
  expect(innerRadius).toBeLessThan(outerRadius - 0.04)

  // O vinil gira mantendo o raio constante em torno do eixo, enquanto o prato metálico fica fixo
  const spunGroove = new Vector3().fromBufferAttribute(positions, 4)
  expect(Math.hypot(spunGroove.x - spindle[0], spunGroove.z - spindle[2])).toBeCloseTo(0.1, 4)
  expect(spunGroove.z).toBeGreaterThan(spindle[2] + 0.09)
  expect(Array.from(positions.array.slice(15, 18))).toEqual(Array.from(rest.slice(15, 18)))

  // Retorno completo restaura todos os vértices originais
  move(0, { groove: 0, spin: 0 })
  for (let i = 0; i < rest.length; i++) {
    expect(positions.array[i]).toBeCloseTo(rest[i], 5)
  }
})

describe('createVinylAudio', () => {
  it('permanece em silêncio no destravamento, aplica fade no pouso e suaviza ao levantar', async () => {
    vi.useFakeTimers()
    try {
      const fake = createFakeAudio()
      const player = createVinylAudio({
        tracks: ['/a.mp3', '/b.mp3', '/c.mp3'],
        createAudio: () => fake,
        useWebAudio: false,
      })

      player.unlock()
      await Promise.resolve()
      expect(fake.volume).toBe(0)
      expect(fake.paused).toBe(true)

      player.land()
      expect(fake.src).toBe('/a.mp3')
      expect(fake.paused).toBe(false)
      expect(fake.volume).toBe(0)

      vi.advanceTimersByTime(FADE_IN_MS / 2)
      expect(fake.volume).toBeGreaterThan(0.1)
      expect(fake.volume).toBeLessThan(DEFAULT_VOLUME)

      vi.advanceTimersByTime(FADE_IN_MS)
      expect(fake.volume).toBeCloseTo(DEFAULT_VOLUME, 4)

      player.lift()
      vi.advanceTimersByTime(FADE_OUT_MS / 2)
      expect(fake.paused).toBe(false)
      expect(fake.volume).toBeLessThan(DEFAULT_VOLUME)

      vi.advanceTimersByTime(FADE_OUT_MS)
      expect(fake.volume).toBeCloseTo(0, 4)
      expect(fake.paused).toBe(true)

      player.dispose()
    } finally {
      vi.useRealTimers()
    }
  })

  it('troca de disco em ciclo e avança automaticamente ao fim da faixa', () => {
    vi.useFakeTimers()
    try {
      const fake = createFakeAudio()
      const player = createVinylAudio({
        tracks: ['/1.mp3', '/2.mp3', '/3.mp3'],
        createAudio: () => fake,
        useWebAudio: false,
      })

      player.land()
      vi.advanceTimersByTime(FADE_IN_MS)
      expect(fake.src).toBe('/1.mp3')

      player.queueNextTrack()
      player.crossfadeToQueued()
      vi.advanceTimersByTime(FADE_OUT_MS)
      expect(fake.src).toBe('/2.mp3')
      expect(fake.paused).toBe(false)
      vi.advanceTimersByTime(FADE_IN_MS)
      expect(fake.volume).toBeCloseTo(DEFAULT_VOLUME, 4)

      // Ao terminar naturalmente enquanto a agulha está no disco, continua na próxima faixa
      fake.emitEnded()
      expect(fake.src).toBe('/3.mp3')
      expect(fake.paused).toBe(false)

      // Volta ao primeiro disco após o último
      fake.emitEnded()
      expect(fake.src).toBe('/1.mp3')

      player.dispose()
    } finally {
      vi.useRealTimers()
    }
  })
})
