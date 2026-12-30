import { useCallback, useEffect, useState } from 'react'
import type { MuralItem } from '../../content'
import { DEFAULT_ASPECT } from './muralGeometry'

export type MuralCard = { item: MuralItem; aspect: number; markdown?: string }

function resumeUrl(item: MuralItem) {
  if (item.type === 'resume' && typeof item.content === 'object' && 'markdownUrl' in item.content) {
    return item.content.markdownUrl
  }
}

/** A miniatura e a folha ampliada compartilham o texto e o estado de carregamento por URL. */
function useResumeDocuments(items: MuralItem[]) {
  const [documents, setDocuments] = useState<Record<string, string>>({})
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const urls = new Set(items.map(resumeUrl))
    for (const url of urls) {
      if (!url) continue
      fetch(url, { cache: 'no-cache', signal })
        .then((response) => (response.ok ? response.text() : ''))
        .catch(() => '')
        .then((text) => {
          if (!signal.aborted) setDocuments((previous) => ({ ...previous, [url]: text }))
        })
    }
    return () => controller.abort()
  }, [items])
  return documents
}

/** A foto, o alfinete e o alvo HTML acompanham a proporção real da imagem carregada. */
export function useMuralCards(items: MuralItem[]) {
  const documents = useResumeDocuments(items)
  const [aspects, setAspects] = useState<Record<string, number>>({})
  const onAspect = useCallback((id: string, aspect: number) => {
    setAspects((previous) => (previous[id] === aspect ? previous : { ...previous, [id]: aspect }))
  }, [])

  const resumeUrls = items.map(resumeUrl).filter((url): url is string => Boolean(url))
  const documentsReady = resumeUrls.every((url) => url in documents)

  const cards = items.map((item) => {
    const url = resumeUrl(item)
    return { item, aspect: aspects[item.id] ?? DEFAULT_ASPECT, markdown: url ? documents[url] : undefined }
  })

  return { cards, onAspect, documentsReady }
}
