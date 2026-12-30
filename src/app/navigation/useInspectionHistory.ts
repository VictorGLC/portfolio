import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Key } from '../../content'
import { parseRoute } from './routes'

function inspectedItem(section: Key | null): string | null {
  if (section !== 'about' && section !== 'gallery') return null
  const entry = history.state
  return entry?.section === section && typeof entry.inspect === 'string' ? entry.inspect : null
}

/** Uma entrada por inspeção. Voltar fecha a peça antes de sair da seção. */
export function useInspectionHistory(current: Key | null) {
  const [inspectedId, setInspectedId] = useState(() => inspectedItem(current))
  const inspectedIdRef = useRef(inspectedId)

  const openInspect = useCallback(
    (id: string) => {
      if (inspectedIdRef.current === id) return
      inspectedIdRef.current = id
      const entry = { section: current, inspect: id }
      const url = location.pathname + location.search
      if (history.state?.inspect) history.replaceState(entry, '', url)
      else history.pushState(entry, '', url)
      setInspectedId(id)
    },
    [current],
  )

  const closeInspect = useCallback(() => {
    if (!inspectedIdRef.current) return
    inspectedIdRef.current = null
    setInspectedId(null)
    if (history.state?.inspect) history.back()
  }, [])

  useLayoutEffect(() => {
    function sync(section: Key | null) {
      const id = inspectedItem(section)
      inspectedIdRef.current = id
      setInspectedId(id)
    }
    const onPopState = () => sync(parseRoute(location.pathname))
    sync(current)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [current])

  // Escape fecha primeiro a inspeção e depois volta à sala.
  useEffect(() => {
    if (!inspectedId) return
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      ev.preventDefault()
      ev.stopImmediatePropagation()
      closeInspect()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [inspectedId, closeInspect])

  return { inspectedId, openInspect, closeInspect }
}
