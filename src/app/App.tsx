import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { content, type Data } from '../content'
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
  const [error, setError] = useState(false)

  useEffect(() => {
    content()
      .then(setData)
      .catch(() => setError(true))
  }, [])

  const links = data?.about.links.filter((link) => link.url.startsWith('https://')) ?? []
  return { data, error, links }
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

function StagePoster({ hidden, error }: { hidden: boolean; error: boolean }) {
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
        <p role="alert" className="stage-layer grid place-items-center text-center">
          Não foi possível carregar o conteúdo.
        </p>
      )}
    </>
  )
}

export function App() {
  const { data, error, links } = usePortfolioContent()
  const navigation = useNavigation()
  const { current, selected, select, navigate } = navigation
  const initialHome = useRef(!current).current
  const startup = useStartupState(Boolean(data))
  const [webglFailed, setWebglFailed] = useState(false)

  return (
    <>
      <Preloader progress={startup.progress} ready={startup.complete} active={!webglFailed && !error} />
      <main className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_clamp(44px,7vh,60px)] bg-background [@media(max-height:420px)]:grid-rows-[auto_minmax(0,1fr)_40px]">
        <Header navigation={navigation} links={links} showGallery={!webglFailed} />
        <section
          className="stage relative isolate mx-[clamp(4px,1.5vw,24px)] min-h-0"
          aria-label="Laboratório fotográfico"
        >
          <StagePoster hidden={startup.frameReady && !webglFailed} error={error} />
          {data && !webglFailed && (
            <Guard onFail={() => setWebglFailed(true)}>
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

          {webglFailed && (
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
