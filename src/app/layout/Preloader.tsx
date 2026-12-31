import { useEffect, useState } from 'react'

type PreloaderProps = {
  progress?: number
  ready: boolean
  active: boolean
}

const FADE_MS = 340

function prefersReducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function useSmoothedPercent(progress: number, ready: boolean, active: boolean, done: boolean) {
  const [displayed, setDisplayed] = useState(0)

  useEffect(() => {
    if (!active || done) return
    const target = ready ? 100 : progress
    let frame = 0
    const step = () => {
      setDisplayed((current) => {
        const diff = target - current
        if (Math.abs(diff) < 0.4) return target
        frame = requestAnimationFrame(step)
        return current + diff * 0.22
      })
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [progress, ready, active, done])

  return Math.min(100, Math.round(ready ? 100 : displayed))
}

/** Tela de carregamento minimalista exibindo apenas o progresso real até a cena ficar pronta. */
export function Preloader({ progress, ready, active }: PreloaderProps) {
  const [done, setDone] = useState(false)
  const reduced = prefersReducedMotion()
  const exiting = ready && active
  const percent = useSmoothedPercent(progress ?? 0, ready, active, done)

  useEffect(() => {
    if (!exiting || done) return
    if (reduced) {
      setDone(true)
      return
    }
    const timer = setTimeout(() => setDone(true), FADE_MS + 20)
    return () => clearTimeout(timer)
  }, [exiting, done, reduced])

  if (!active || done || (ready && reduced)) return null

  return (
    <div
      id="preloader"
      role="status"
      aria-live="polite"
      aria-label="Revelando laboratório"
      data-exiting={exiting ? 'true' : undefined}
      className={[
        'fixed inset-0 z-50 grid place-items-center bg-background transition-opacity duration-[340ms] ease-out motion-reduce:transition-none',
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100',
      ].join(' ')}
    >
      <p className="text-center font-display text-[clamp(22px,4.2vmin,44px)] leading-none font-medium tracking-[.01em] whitespace-nowrap text-[#ededed] tabular-nums">
        Revelando... {progress !== undefined && percent}%
      </p>
    </div>
  )
}
