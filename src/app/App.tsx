import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { content, type Data, type Key } from '../content'
import { useNavigation } from './navigation/useNavigation'
import { Header } from './layout/Header'
import { Footer } from './layout/Footer'
import { Guard } from './layout/Guard'
import { FallbackStage } from './layout/FallbackStage'
import { Preloader } from './layout/Preloader'

const PortfolioScene = lazy(() => import('./PortfolioScene'))
const ASSET_TIMEOUT_MS = 3000

function usePortfolioContent() {
  const [data, setData] = useState<Data>()

  useEffect(() => {
    content().then(setData)
  }, [])

  const links = data?.about?.links.filter((link) => link.url.startsWith('https://')) ?? []
  const resume = data?.mural.find((item) => item.type === 'resume')?.content
  const resumeUrl = typeof resume === 'object' && 'pdfUrl' in resume ? resume.pdfUrl : undefined
  return { data, links, resumeUrl, muralMissing: data?.mural.length === 0 }
}

function sectionError(data: Data | undefined, current: Key | null, fallback: boolean) {
  if (!data) return null
  if (current === 'projects' && !data.projects.length) return 'Não foi possível carregar os projetos.'
  if (current === 'gallery' && !data.gallery) return 'Não foi possível carregar a galeria.'
  if (current === 'about' && fallback && !data.about) return 'Não foi possível carregar a apresentação.'
  return null
}

/** Agrega o progresso real do conteúdo, do GLB e das texturas dinâmicas da sala. */
function useStartupState(hasData: boolean) {
  const [modelRatio, setModelRatio] = useState(0)
  const [frameReady, setFrameReady] = useState(false)
  const [galleryReady, setGalleryReady] = useState(false)
  const [muralReady, setMuralReady] = useState(false)
  const [timedOut, setTimedOut] = useState(false)

  const onProgress = useCallback((ratio: number) => {
    setModelRatio((previous) => (ratio > previous ? ratio : previous))
  }, [])
  const onGalleryReady = useCallback(() => setGalleryReady(true), [])
  const onMuralReady = useCallback(() => setMuralReady(true), [])

  useEffect(() => {
    if (!frameReady || (galleryReady && muralReady)) return
    const timer = setTimeout(() => setTimedOut(true), ASSET_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [frameReady, galleryReady, muralReady])

  const complete = frameReady && ((galleryReady && muralReady) || timedOut)
  const progress =
    (hasData ? 12 : 4) +
    modelRatio * 60 +
    (frameReady ? 8 : 0) +
    (galleryReady ? 10 : 0) +
    (muralReady ? 10 : 0)

  return {
    progress: complete ? 100 : Math.min(99, progress),
    complete,
    frameReady,
    setFrameReady,
    onProgress,
    onGalleryReady,
    onMuralReady,
  }
}

function StagePoster({ hidden, error }: { hidden: boolean; error: string | null }) {
  return (
    <>
      <img
        id="poster"
        className="stage-layer transition-opacity duration-[320ms] ease-[ease] aria-hidden:opacity-0"
        alt="Laboratório fotográfico em miniatura"
        aria-hidden={hidden}
        src="/media/room/diorama.webp?layout=mural-1"
      />
      {error && (
        <p
          role="alert"
          className="absolute inset-0 z-10 grid place-items-center bg-background/90 p-4 text-center"
        >
          {error}
        </p>
      )}
    </>
  )
}

/** Só testa o WebGL após uma falha, evitando criar um contexto extra na abertura normal. */
function sceneFailure() {
  const context = document.createElement('canvas').getContext('webgl2')
  if (!context) return 'webgl'
  context.getExtension('WEBGL_lose_context')?.loseContext()
  return 'scene'
}

export function App() {
  const { data, links, resumeUrl, muralMissing } = usePortfolioContent()
  const navigation = useNavigation()
  const { current, selected, select, navigate } = navigation
  const initialHome = useRef(!current).current
  const startup = useStartupState(Boolean(data))
  const [failure, setFailure] = useState<'webgl' | 'scene' | null>(null)
  const sceneFailed = failure === 'scene'

  if (failure === 'webgl') return <Preloader progress={startup.progress} ready={false} active />

  const fallback = sceneFailed || (current === 'about' && muralMissing)
  const error = sectionError(data, current, fallback)

  return (
    <>
      <Preloader progress={startup.progress} ready={startup.complete} active={!sceneFailed} />
      <main className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_clamp(44px,7vh,60px)] bg-background [@media(max-height:420px)]:grid-rows-[auto_minmax(0,1fr)_40px]">
        <Header navigation={navigation} links={links} resumeUrl={resumeUrl} showGallery={!sceneFailed} />
        <section
          className="stage relative isolate mx-[clamp(4px,1.5vw,24px)] min-h-0"
          aria-label="Laboratório fotográfico"
        >
          <StagePoster hidden={startup.frameReady && !sceneFailed} error={error} />
          {data && !sceneFailed && (
            <Guard onFail={() => setFailure(sceneFailure())}>
              <Suspense fallback={null}>
                <PortfolioScene
                  data={data}
                  selected={selected}
                  select={select}
                  current={current}
                  setCurrent={navigate}
                  setReady={startup.setFrameReady}
                  onProgress={startup.onProgress}
                  onGalleryReady={startup.onGalleryReady}
                  onMuralReady={startup.onMuralReady}
                  revealZoom={startup.complete && initialHome}
                />
              </Suspense>
            </Guard>
          )}

          {fallback && !error && (
            <FallbackStage
              data={data}
              selected={selected}
              select={select}
              current={current}
              navigate={navigate}
            />
          )}
        </section>
        <Footer links={links} />
      </main>
    </>
  )
}
