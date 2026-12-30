import { Html } from '@react-three/drei/web/Html.js'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Vector3 } from 'three'
import type { MuralItem } from '../../content'
import { projectedItem, targetPosition } from './muralGeometry'
import type { MuralCard } from './useMuralCards'

export function itemAccessibleLabel(item: MuralItem): string {
  if (item.type === 'polaroid') {
    return `Fotografia — ${item.caption || item.image?.alt || item.id}`
  }
  if (typeof item.content !== 'object') return item.id
  return item.type === 'note' ? `Nota adesiva — ${item.content.title}` : item.content.title
}

/** O portal HTML do Drei pode reaparecer depois que a animação devolve a peça ao mural. */
function restoreFocus(id: string) {
  const maxAttempts = 90
  let token = 0
  let tries = 0
  const attempt = () => {
    const target = document.getElementById('mural-item-' + id)
    target?.focus({ preventScroll: true })
    if (target && document.activeElement === target) return
    if (++tries < maxAttempts) token = requestAnimationFrame(attempt)
  }
  token = requestAnimationFrame(attempt)
  return () => cancelAnimationFrame(token)
}

/** Mantém a peça oculta na cena até a inspeção concluir a animação de retorno. */
export function useMuralInspection(activeMural: boolean, openId: string | null) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const lastFocusedIdRef = useRef('')
  const onReturn = useCallback(() => setActiveId(null), [])
  useLayoutEffect(() => {
    if (!activeMural) {
      setActiveId(null)
      lastFocusedIdRef.current = ''
    } else if (openId) {
      lastFocusedIdRef.current = openId
      setActiveId(openId)
    }
  }, [activeMural, openId])

  useEffect(() => {
    if (activeId || openId || !activeMural || !lastFocusedIdRef.current) return
    const returnId = lastFocusedIdRef.current
    lastFocusedIdRef.current = ''
    return restoreFocus(returnId)
  }, [openId, activeId, activeMural])
  return { activeId, onReturn }
}

type TargetProps = {
  card: MuralCard
  anchorPos: Vector3
  index: number
  muralZoom: number
  onOpenItem: (id: string) => void
}

export function MuralTarget({ card, anchorPos, index, muralZoom, onOpenItem }: TargetProps) {
  const { item, aspect } = card
  const projection = projectedItem(item, aspect, muralZoom)
  const worldPos = targetPosition(anchorPos, index, projection, muralZoom)
  const { width: wPx, height: hPx } = projection
  const pad = 8
  // Manter o contorno claro sobre a cortiça, fora da borda branca do papel.
  const edge = 2
  const right = wPx + edge
  const bottom = hPx + edge
  const points = [-edge, -edge, right, -edge, right, bottom, -edge, bottom].join(' ')

  return (
    <Html center position={worldPos}>
      <button
        type="button"
        id={`mural-item-${item.id}`}
        data-item-type={item.type}
        className="target mural-target"
        style={{
          width: Math.max(44, wPx),
          height: Math.max(44, hPx),
          transform: `rotate(${item.rotation}deg)`,
        }}
        aria-label={itemAccessibleLabel(item)}
        onClick={() => onOpenItem(item.id)}
      >
        <svg
          style={{ width: `${wPx + pad * 2}px`, height: `${hPx + pad * 2}px` }}
          viewBox={`${-pad} ${-pad} ${wPx + pad * 2} ${hPx + pad * 2}`}
          aria-hidden="true"
        >
          <polygon points={points} vectorEffect="non-scaling-stroke" />
        </svg>
      </button>
    </Html>
  )
}
