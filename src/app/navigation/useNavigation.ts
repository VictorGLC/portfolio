import { useCallback, useState, useEffect, useRef } from 'react'
import type { Key } from '../../content'
import { parseRoute, routePath } from './routes'

export type Navigation = ReturnType<typeof useNavigation>

function useMenu() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node
      if (menuRef.current?.contains(target) || toggleRef.current?.contains(target)) return
      setMenuOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [menuOpen])

  return { menuOpen, setMenuOpen, menuRef, toggleRef }
}

export function useNavigation() {
  const [current, setCurrentState] = useState<Key | null>(() => parseRoute(location.pathname))
  const [selected, setSelected] = useState<string | null>(() => history.state?.project ?? null)
  const select = useCallback((id: string | null) => {
    if (id === null) {
      history.back()
      return
    }
    const entry = { section: 'projects', project: id }
    if (history.state?.project) history.replaceState(entry, '')
    else history.pushState(entry, '')
    setSelected(id)
  }, [])
  const { menuOpen, setMenuOpen, menuRef, toggleRef } = useMenu()
  const navigate = useCallback((next: Key | null) => {
    const targetPath = routePath(next)
    if (location.pathname !== targetPath)
      history.pushState({ section: next }, '', targetPath + location.search)
    setSelected(null)
    setCurrentState(next)
    setMenuOpen(false)
  }, [])

  useEffect(() => {
    document.title = 'Victor Costa'
  }, [current])

  useEffect(() => {
    const onPopState = () => {
      setSelected(history.state?.project ?? null)
      setCurrentState(parseRoute(location.pathname))
      setMenuOpen(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      if (document.querySelector('dialog[open]')) return
      if (menuOpen) {
        ev.preventDefault()
        setMenuOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (current === 'projects' && selected) {
        select(null)
      } else if (current !== null) {
        navigate(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen, current, navigate, select, selected])

  function back() {
    if (history.state?.inspect) history.back()
    else if (current === 'projects' && selected) select(null)
    else navigate(null)
  }

  return { current, selected, select, navigate, back, menuOpen, setMenuOpen, menuRef, toggleRef }
}
