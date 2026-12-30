import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Kind, inspectionPlacement } from './inspectionGeometry'
import { developPhoto } from './photoDevelopment'

type Motion = {
  kind: Kind
  open: boolean
  onReturn: () => void
  placement: ReturnType<typeof inspectionPlacement>
}
type Layers = { dialog: RefObject<HTMLDivElement | null>; frame: RefObject<HTMLDivElement | null> }

/** Mantém a largura de composição constante para evitar novas quebras de texto durante o zoom. */
function flightFrames(kind: Kind, placement: Motion['placement'], reduce: boolean): Keyframe[] {
  if (reduce) return [{ opacity: 0 }, { opacity: 1 }]
  const { start, paperH, endH } = placement
  const end = 'translate(0px,0px) rotate(0deg) scale(1)'
  if (kind === 'resume')
    return [
      { transform: start, height: paperH + 'px' },
      { transform: end, height: endH + 'px' },
    ]
  return [{ transform: start }, { transform: end }]
}

function animateInspection(
  layer: HTMLElement,
  card: HTMLElement,
  { kind, placement }: Pick<Motion, 'kind' | 'placement'>,
) {
  const scroll = card.querySelector('.resume-scroll')
  if (scroll) scroll.scrollTop = 0
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const duration = reduce ? 80 : 480
  const options = { duration, easing: 'cubic-bezier(.32,.55,.24,1)', fill: 'both' as const }
  const flight = card.animate(flightFrames(kind, placement, reduce), options)
  const shade = layer.animate(
    [{ backgroundColor: 'transparent' }, { backgroundColor: 'rgba(5,4,5,.78)' }],
    options,
  )
  const controls = Array.from(card.querySelectorAll('.inspect-close-btn, .resume-pdf-btn'))
  const buttons = controls.map((el) => el.animate([{ opacity: 0, offset: 0.65 }, { opacity: 1 }], options))
  const animations = [flight, shade, ...buttons]
  if (kind === 'print' || kind === 'film') {
    if (!reduce) animations.push(...developPhoto(card))
  } else {
    animations.push(
      card.animate([{ filter: 'brightness(.9) sepia(.15)' }, { filter: 'none', offset: 0.45 }], options),
    )
  }
  return animations
}

/** Sincroniza o retorno com a posição atual da ampliação, inclusive ao interromper a revelação. */
function playInspection(
  animations: Animation[],
  layer: HTMLElement,
  { open, onReturn }: Pick<Motion, 'open' | 'onReturn'>,
) {
  const [flight] = animations
  if (open) {
    layer.querySelector('button')?.focus({ preventScroll: true })
    if (flight && flight.playbackRate < 0) {
      animations.forEach((a) => {
        a.playbackRate = 1
        a.play()
      })
    }
    return
  }
  const flightTime = Number(flight?.currentTime ?? 0)
  if (!flight || flightTime <= 0) {
    onReturn()
    return
  }
  animations.forEach((a) => {
    const elapsed = Number(a.currentTime ?? flightTime)
    a.playbackRate = -1.25 * (elapsed / flightTime || 1)
    a.play()
  })
  flight.onfinish = onReturn
  return () => {
    flight.onfinish = null
  }
}

/** Recria a trajetória ao redimensionar e inverte as mesmas animações ao fechar. */
export function useInspectionMotion({ dialog, frame }: Layers, motion: Motion) {
  const animationsRef = useRef<Animation[]>([])
  const { kind, placement, open, onReturn } = motion
  useLayoutEffect(() => {
    const animations = animateInspection(dialog.current!, frame.current!, { kind, placement })
    animationsRef.current = animations
    return () => animations.forEach((animation) => animation.cancel())
  }, [dialog, frame, kind, placement])
  useLayoutEffect(
    () => playInspection(animationsRef.current, dialog.current!, { open, onReturn }),
    [dialog, open, onReturn, kind, placement],
  )
}
