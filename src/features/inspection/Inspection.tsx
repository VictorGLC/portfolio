import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { inspectionPlacement, type Kind, type Origin } from './inspectionGeometry'
import { useInspectionMotion } from './useInspectionMotion'
export type { Origin } from './inspectionGeometry'

function useInspectionFocus(dialog: RefObject<HTMLDivElement | null>, open: boolean) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== 'Tab') return
      const root = dialog.current
      if (!root) return
      const focusables = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'))
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault()
        last.focus()
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, dialog])
}

export function Inspection({
  kind,
  label,
  origin,
  stageW,
  stageH,
  active = true,
  open,
  onReturn,
  onClose,
  children,
}: {
  kind: Kind
  label: string
  origin: Origin
  stageW: number
  stageH: number
  open: boolean
  active?: boolean
  onReturn: () => void
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const { x, y, width, height, angle } = origin
  const placement = useMemo(
    () => inspectionPlacement(kind, { x, y, width, height, angle }, { width: stageW, height: stageH }),
    [kind, x, y, width, height, angle, stageW, stageH],
  )
  const { endW, endH, compact, top } = placement
  useInspectionMotion({ dialog, frame }, { kind, open, onReturn, placement })
  useInspectionFocus(dialog, open)

  return (
    <div
      ref={dialog}
      role={active ? 'dialog' : undefined}
      aria-modal="true"
      aria-label={label}
      className={active ? 'mural-inspect-layer pointer-events-auto relative overflow-hidden' : undefined}
      style={{ width: stageW, height: stageH }}
      onClick={(ev) => {
        if (open && ev.target === ev.currentTarget) onClose()
      }}
    >
      <div
        ref={frame}
        className={'mural-inspect-frame is-' + kind + (compact ? ' is-compact' : '')}
        style={{ width: endW, height: endH, top }}
      >
        <button
          type="button"
          id={active ? 'inspect-close' : undefined}
          className="inspect-close-btn absolute top-0 right-[-52px] z-[5] grid size-[44px] place-items-center border border-solid border-foreground/28 bg-[rgba(18,16,17,0.92)] text-[22px] leading-none text-foreground transition-colors"
          aria-label="Fechar inspeção"
          onClick={onClose}
        >
          <span aria-hidden="true">×</span>
        </button>
        {children}
      </div>
    </div>
  )
}
