const DEVELOPMENT_TIMING: KeyframeAnimationOptions = {
  duration: 1300,
  easing: 'cubic-bezier(.38,0,.29,1)',
  fill: 'both',
}

const PRINT_EXPOSURE: Keyframe[] = [
  { filter: 'grayscale(1) contrast(1) brightness(1) blur(0px)' },
  { filter: 'grayscale(1) contrast(.56) brightness(1.14) blur(1.1px)', offset: 0.24 },
  { filter: 'grayscale(1) contrast(.93) brightness(1.04) blur(.2px)', offset: 0.55 },
  { filter: 'grayscale(.24) contrast(1) brightness(1) blur(0px)', offset: 0.8 },
  { filter: 'none' },
]

// O positivo já tem cor quando surge sob o negativo. Interpolar a inversão apagaria os detalhes.
const FILM_EXPOSURE: Keyframe[] = [
  { filter: 'grayscale(.6) contrast(.56) brightness(1.14) blur(1.1px)' },
  { filter: 'grayscale(.34) contrast(.9) brightness(1.06) blur(.45px)', offset: 0.4 },
  { filter: 'grayscale(.12) contrast(1) brightness(1) blur(0px)', offset: 0.76 },
  { filter: 'none' },
]

const NEGATIVE_FADE: Keyframe[] = [
  { opacity: 1 },
  { opacity: 0.98, offset: 0.14 },
  { opacity: 0.26, offset: 0.42 },
  { opacity: 0, offset: 0.72 },
  { opacity: 0 },
]

/** Revela a prova ou os três quadros da tira sob a mesma luz de segurança. */
export function developPhoto(card: HTMLElement) {
  const light = card.querySelector('.line-safelight')!
  const animations = [
    light.animate(
      [{ opacity: 1 }, { opacity: 0.95, offset: 0.2 }, { opacity: 0.55, offset: 0.52 }, { opacity: 0 }],
      DEVELOPMENT_TIMING,
    ),
  ]
  const negatives = card.querySelectorAll('.line-negative')
  const exposure = negatives.length ? FILM_EXPOSURE : PRINT_EXPOSURE
  for (const image of card.querySelectorAll('figure img')) {
    animations.push(image.animate(exposure, { ...DEVELOPMENT_TIMING, fill: 'backwards' }))
  }
  for (const negative of negatives) {
    animations.push(negative.animate(NEGATIVE_FADE, DEVELOPMENT_TIMING))
  }
  return animations
}
