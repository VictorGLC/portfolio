export type Song = { title: string; artist: string }

export const SONGS = [
  { title: 'Night on the Docks - Sax', artist: 'Kevin MacLeod' },
  { title: 'Lost In The City', artist: 'HoliznaCC0' },
  { title: 'Fragile', artist: 'Lucien Kemper x Fachhochschule Dortmund' },
  { title: 'Creepy Piano 1', artist: 'HoliznaCC0' },
] as const

const trackUrls = SONGS.map(
  ({ artist, title }) => '/media/songs/' + encodeURIComponent(artist + ' - ' + title + '.mp3'),
)

export const DEFAULT_VOLUME = 0.38
export const FADE_IN_MS = 340
export const FADE_OUT_MS = 180

export type AudioElementLike = {
  src: string
  preload: string
  volume: number
  currentTime: number
  duration?: number
  paused: boolean
  play: () => Promise<unknown>
  pause: () => void
  addEventListener: (type: 'ended', listener: () => void) => void
  removeEventListener: (type: 'ended', listener: () => void) => void
}

type GainChannel = {
  resume: () => void
  rampTo: (target: number, durationMs: number) => void
  close: () => void
}

function createWebGain(element: HTMLAudioElement): GainChannel | null {
  const win = window as Window & { webkitAudioContext?: typeof AudioContext }
  const Ctx = window.AudioContext ?? win.webkitAudioContext
  if (!Ctx) return null
  const ctx = new Ctx()
  const source = ctx.createMediaElementSource(element)
  const gain = ctx.createGain()
  gain.gain.value = 0
  source.connect(gain)
  gain.connect(ctx.destination)
  return {
    resume() {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    },
    rampTo(target, durationMs) {
      const now = ctx.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(gain.gain.value, now)
      gain.gain.linearRampToValueAtTime(target, now + durationMs / 1000)
    },
    close() {
      source.disconnect()
      gain.disconnect()
      void ctx.close().catch(() => {})
    },
  }
}

function createFallbackGain(audio: AudioElementLike): GainChannel {
  let timer: ReturnType<typeof setInterval> | null = null
  const clear = () => {
    if (timer !== null) clearInterval(timer)
    timer = null
  }
  return {
    resume() {},
    rampTo(target, durationMs) {
      clear()
      if (durationMs <= 0) {
        audio.volume = target
        return
      }
      const start = audio.volume
      const steps = Math.max(1, Math.round(durationMs / 20))
      let step = 0
      timer = setInterval(() => {
        step += 1
        audio.volume = start + ((target - start) * step) / steps
        if (step >= steps) clear()
      }, 20)
    },
    close: clear,
  }
}

function initGainChannel(el: AudioElementLike, allowWebAudio: boolean): GainChannel {
  if (allowWebAudio && typeof HTMLAudioElement !== 'undefined' && el instanceof HTMLAudioElement) {
    el.volume = 1
    const web = createWebGain(el)
    if (web) return web
  }
  el.volume = 0
  return createFallbackGain(el)
}

function createPendingTimer() {
  let id: ReturnType<typeof setTimeout> | null = null
  return {
    clear() {
      if (id !== null) clearTimeout(id)
      id = null
    },
    schedule(fn: () => void, ms: number) {
      this.clear()
      id = setTimeout(() => {
        id = null
        fn()
      }, ms)
    },
  }
}

export type VinylAudioOptions = {
  tracks?: readonly string[]
  createAudio?: () => AudioElementLike
  useWebAudio?: boolean
  onTrackEnd?: () => void
  onPlaying?: (index: number | null) => void
}

type EngineState = {
  tracks: readonly string[]
  createAudio: () => AudioElementLike
  useWebAudio: boolean
  onTrackEnd?: () => void
  onPlaying?: (index: number | null) => void
  timer: ReturnType<typeof createPendingTimer>
  audio: AudioElementLike | null
  channel: GainChannel | null
  trackIndex: number
  loadedIndex: number
  engaged: boolean
  primed: boolean
  onEnded: () => void
}

function syncTrack(state: EngineState, el: AudioElementLike) {
  if (state.loadedIndex === state.trackIndex) return
  state.loadedIndex = state.trackIndex
  el.src = state.tracks[state.trackIndex]
  el.currentTime = 0
}

function startFadeIn(state: EngineState, el: AudioElementLike) {
  state.channel?.rampTo(0, 0)
  const index = state.loadedIndex
  void el
    .play()
    .then(() => {
      if (state.engaged && state.audio === el && state.loadedIndex === index) state.onPlaying?.(index)
    })
    .catch(() => {})
  state.channel?.rampTo(DEFAULT_VOLUME, FADE_IN_MS)
}

function ensureAudio(state: EngineState) {
  if (state.audio) return state.audio
  const el = state.createAudio()
  el.preload = 'none'
  el.addEventListener('ended', state.onEnded)
  state.channel = initGainChannel(el, state.useWebAudio)
  state.audio = el
  return el
}

function landTrack(state: EngineState) {
  state.timer.clear()
  state.engaged = true
  state.primed = true
  const el = ensureAudio(state)
  state.channel?.resume()
  if (state.loadedIndex !== state.trackIndex && !el.paused) el.pause()
  syncTrack(state, el)
  if (el.paused) startFadeIn(state, el)
  else {
    state.channel?.rampTo(DEFAULT_VOLUME, FADE_IN_MS)
    state.onPlaying?.(state.loadedIndex)
  }
}

function unlockTrack(state: EngineState) {
  const el = ensureAudio(state)
  state.channel?.resume()
  if (state.primed) return
  state.primed = true
  syncTrack(state, el)
  state.channel?.rampTo(0, 0)
  void el
    .play()
    .then(() => {
      if (!state.engaged && state.audio === el) {
        el.pause()
        el.currentTime = 0
      }
    })
    .catch(() => {})
}

function crossfadeTrack(state: EngineState) {
  const el = ensureAudio(state)
  state.channel?.resume()
  if (!state.engaged || el.paused) return landTrack(state)
  state.channel?.rampTo(0, FADE_OUT_MS)
  state.timer.schedule(() => {
    if (!state.engaged) return
    el.pause()
    syncTrack(state, el)
    startFadeIn(state, el)
  }, FADE_OUT_MS)
}

/**
 * Reproduz as faixas do vinil com fade suave no pouso e na subida da agulha.
 * Usa GainNode para manter volume fixo e fades mesmo no iOS, destravando o elemento no gesto.
 */
export function createVinylAudio(options: VinylAudioOptions = {}) {
  const state: EngineState = {
    tracks: options.tracks ?? trackUrls,
    createAudio: options.createAudio ?? (() => new Audio()),
    useWebAudio: options.useWebAudio ?? true,
    onTrackEnd: options.onTrackEnd,
    onPlaying: options.onPlaying,
    timer: createPendingTimer(),
    audio: null,
    channel: null,
    trackIndex: 0,
    loadedIndex: -1,
    engaged: false,
    primed: false,
    onEnded: () => {
      if (!state.engaged || !state.audio) return
      if (state.onTrackEnd) return state.onTrackEnd()
      state.trackIndex = (state.trackIndex + 1) % state.tracks.length
      syncTrack(state, state.audio)
      startFadeIn(state, state.audio)
    },
  }

  return {
    get trackIndex() {
      return state.trackIndex
    },
    trackProgress() {
      if (!state.audio || state.loadedIndex !== state.trackIndex) return 0
      const dur = state.audio.duration ?? 0
      return Number.isFinite(dur) && dur > 0 ? Math.min(1, Math.max(0, state.audio.currentTime / dur)) : 0
    },
    unlock: () => unlockTrack(state),
    land: () => landTrack(state),
    lift() {
      state.engaged = false
      state.onPlaying?.(null)
      if (!state.audio) return
      const el = state.audio
      state.channel?.rampTo(0, FADE_OUT_MS)
      state.timer.schedule(() => {
        if (!state.engaged) el.pause()
      }, FADE_OUT_MS)
    },
    queueNextTrack() {
      state.trackIndex = (state.trackIndex + 1) % state.tracks.length
    },
    crossfadeToQueued: () => crossfadeTrack(state),
    dispose() {
      state.timer.clear()
      state.engaged = false
      state.channel?.close()
      state.channel = null
      if (!state.audio) return
      state.audio.removeEventListener('ended', state.onEnded)
      state.audio.pause()
      state.audio.src = ''
      state.audio = null
    },
  }
}
