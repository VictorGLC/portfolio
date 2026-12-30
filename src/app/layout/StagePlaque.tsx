import { useRef, useSyncExternalStore } from 'react'
import type { Key } from '../../content'
import { sections } from '../navigation/routes'

export type HoverTarget = Key | 'turntable' | 'records'

export type HoverChannel = {
  set: (key: HoverTarget | null) => void
  subscribe: (listener: () => void) => () => void
  get: () => HoverTarget | null
}

/** Canal leve fora do Canvas para atualizar a dica sem redesenhar o WebGL. */
export function createHoverChannel(): HoverChannel {
  let current: HoverTarget | null = null
  const listeners = new Set<() => void>()
  return {
    set(key) {
      if (current === key) return
      current = key
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    get: () => current,
  }
}

const LABELS = {
  ...Object.fromEntries(sections.map((section) => [section.key, section.label])),
  turntable: 'Toca-discos',
  records: 'Trocar disco',
} as Record<HoverTarget, string>

export function StagePlaque({ channel, visible }: { channel: HoverChannel; visible: boolean }) {
  const hovered = useSyncExternalStore(channel.subscribe, channel.get)
  const lastLabel = useRef('')
  const activeLabel = hovered ? LABELS[hovered] : null
  if (activeLabel) lastLabel.current = activeLabel
  if (!visible) return null

  return (
    <div
      className="stage-plaque pointer-events-none absolute top-[10px] left-1/2 z-20 grid -translate-x-1/2 place-items-center text-center font-display text-xl text-[14px] whitespace-nowrap touch-layout:top-[clamp(14px,5vh,40px)]"
      aria-live="polite"
    >
      <span
        className={[
          'col-start-1 row-start-1 text-[#8a8a8a] transition-opacity duration-[160ms] ease-out motion-reduce:transition-none',
          activeLabel ? 'opacity-0' : 'opacity-100',
        ].join(' ')}
      >
        <span className="touch-layout:hidden">Passe o mouse pelos objetos</span>
        <span className="hidden touch-layout:inline">Toque em um objeto</span>
      </span>
      <span
        className={[
          'col-start-1 row-start-1 text-[#ededed] transition-opacity duration-[160ms] ease-out motion-reduce:transition-none',
          activeLabel ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
      >
        {lastLabel.current}
      </span>
    </div>
  )
}
