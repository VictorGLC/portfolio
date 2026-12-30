import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import type { Object3D } from 'three'
import type { GalleryData } from '../../content'
import type { Print } from './dryingLine'
import { lineMask } from './lineMask'
import { printAtlas } from './printAtlas'

/** Retém a peça durante a volta e restaura o foco quando o botão reaparece no HTML do Drei. */
export function useGallerySelection(active: boolean, selected: string | null) {
  const [heldId, setHeldId] = useState<string | null>(null)
  const returnFocus = useRef('')
  const onReturn = useCallback(() => setHeldId(null), [])
  const inspectId = active ? (selected ?? heldId) : null
  useLayoutEffect(() => {
    if (!active) {
      setHeldId(null)
      returnFocus.current = ''
    } else if (selected) {
      returnFocus.current = selected
      setHeldId(selected)
    }
  }, [active, selected])

  useEffect(() => {
    if (!active || inspectId || !returnFocus.current) return
    const id = returnFocus.current
    const token = requestAnimationFrame(() => {
      returnFocus.current = ''
      document.getElementById('gallery-' + id)?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(token)
  }, [active, inspectId])
  return { inspectId, onReturn }
}

type Assets = { scene: Object3D; prints: Print[]; gallery: GalleryData; low: boolean }

/** Decodifica uma vez por conjunto e descarta textura e geometria na troca de qualidade. */
function usePrintAtlas({ prints, gallery, low }: Assets) {
  const invalidate = useThree((state) => state.invalidate)
  const [atlas, setAtlas] = useState<ReturnType<typeof printAtlas>>()
  useEffect(() => {
    const images = [...gallery.photos, ...gallery.negatives].map((p) => {
      const img = new Image()
      img.src = p.src
      return img
    })
    let live = true
    let result: ReturnType<typeof printAtlas> | undefined
    Promise.allSettled(images.map((img) => img.decode())).then(() => {
      if (!live) return
      result = printAtlas(prints, images, { gallery, low })
      setAtlas(result)
      invalidate()
    })
    return () => {
      live = false
      result?.texture.dispose()
      result?.geometry.dispose()
    }
  }, [prints, gallery, low, invalidate])
  return atlas
}

/** Oculta a foto e o papel ao mesmo tempo e restaura o índice compartilhado do GLB ao desmontar. */
export function useGalleryMeshes(assets: Assets, inspectId: string | null) {
  const { scene, prints } = assets
  const invalidate = useThree((state) => state.invalidate)
  const mask = useMemo(() => lineMask(scene, prints), [scene, prints])
  const atlas = usePrintAtlas(assets)
  useLayoutEffect(() => {
    if (atlas) atlas.geometry.setIndex((inspectId && atlas.without[inspectId]) || atlas.all)
    if (mask) mask.geometry.setIndex((inspectId && mask.without[inspectId]) || mask.all)
    invalidate()
  }, [inspectId, mask, atlas, invalidate])
  useLayoutEffect(
    () => () => {
      if (mask) mask.geometry.setIndex(mask.all)
    },
    [mask],
  )
  return atlas
}
