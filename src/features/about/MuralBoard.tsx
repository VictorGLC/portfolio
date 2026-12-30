import { useCallback, useEffect, useRef, useState } from 'react'
import type { Vector3 } from 'three'
import type { MuralItem } from '../../content'
import { MuralCards } from './MuralCards'
import { MuralInspection } from './MuralInspection'
import { MuralTarget, useMuralInspection } from './MuralInteraction'
import { useMuralCards } from './useMuralCards'

export {
  CORK_W,
  CORK_H,
  RESUME_W,
  RESUME_H,
  NOTE_W,
  NOTE_H,
  itemDimensions,
  polaroidDimensions,
} from './muralGeometry'

type MuralBoardProps = {
  anchorPos: Vector3
  items: MuralItem[]
  activeMural: boolean
  muralZoom: number
  stageW: number
  stageH: number
  openId: string | null
  onOpenItem: (id: string) => void
  onRequestClose: () => void
  onReady?: () => void
}

const FONT_WAIT_MS = 500

function useMuralReady(items: MuralItem[], documentsReady: boolean, onReady?: () => void) {
  const [settled, setSettled] = useState<string[]>([])
  const notified = useRef(false)
  const onPhotoSettled = useCallback((id: string) => {
    setSettled((previous) => (previous.includes(id) ? previous : [...previous, id]))
  }, [])

  const polaroidsReady = items
    .filter((item) => item.type === 'polaroid')
    .every((item) => settled.includes(item.id))

  useEffect(() => {
    if (notified.current || !documentsReady || !polaroidsReady) return
    let active = true
    const fonts = document.fonts?.ready ?? Promise.resolve()
    const cap = new Promise<void>((resolve) => setTimeout(resolve, FONT_WAIT_MS))
    Promise.race([fonts, cap]).then(() => {
      if (!active || notified.current) return
      notified.current = true
      onReady?.()
    })
    return () => {
      active = false
    }
  }, [documentsReady, polaroidsReady, onReady])

  return onPhotoSettled
}

/** Sincroniza os papéis da cena com os alvos de teclado e a inspeção em HTML. */
export function MuralBoard({
  anchorPos,
  items,
  activeMural,
  muralZoom,
  stageW,
  stageH,
  openId,
  onOpenItem,
  onRequestClose,
  onReady,
}: MuralBoardProps) {
  const { cards, onAspect, documentsReady } = useMuralCards(items)
  const { activeId, onReturn } = useMuralInspection(activeMural, openId)
  const onPhotoSettled = useMuralReady(items, documentsReady, onReady)

  return (
    <>
      <MuralCards
        anchorPos={anchorPos}
        cards={cards}
        activeId={activeId}
        onAspect={onAspect}
        onPhotoSettled={onPhotoSettled}
      />

      {activeMural &&
        !activeId &&
        !openId &&
        cards.map((card, index) => (
          <MuralTarget
            key={card.item.id}
            card={card}
            index={index}
            anchorPos={anchorPos}
            muralZoom={muralZoom}
            onOpenItem={onOpenItem}
          />
        ))}

      {activeMural && (
        <MuralInspection
          cards={cards}
          stageW={stageW}
          stageH={stageH}
          muralZoom={muralZoom}
          activeId={activeId}
          openId={openId}
          onReturn={onReturn}
          onRequestClose={onRequestClose}
        />
      )}
    </>
  )
}
