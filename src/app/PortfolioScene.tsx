import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei/web/Html.js'
import { SRGBColorSpace } from 'three'
import type { Data, Key } from '../content'
import { MuralBoard } from '../features/about/MuralBoard'
import { Gallery, dryingLine } from '../features/gallery/Gallery'
import { Terminal } from '../features/projects/Terminal'
import type { Song } from '../features/turntable/vinylAudio'
import { Turntable } from '../features/turntable/Turntable'
import type { View } from '../scene/camera/framing'
import { useCameraFlight } from '../scene/camera/useCameraFlight'
import { ExplorationTools } from '../scene/interaction/ExplorationTools'
import { SceneTargets } from '../scene/interaction/SceneTargets'
import { useExploration } from '../scene/interaction/useExploration'
import { useOutsideFrame } from '../scene/interaction/useOutsideFrame'
import { DPR, LOW_QUALITY, probe, useRenderMetrics } from '../scene/rendering/probe'
import { useRoomModel } from '../scene/rendering/useRoomModel'
import { createHoverChannel, StagePlaque, type HoverChannel } from './layout/StagePlaque'
import { useInspectionHistory } from './navigation/useInspectionHistory'
import { FIXED_TARGETS, SECTION_KEYS, sectionAnchors, sectionTargets } from './sectionTargets'

type Props = {
  selected: string | null
  select: (id: string | null) => void
  data: Data
  current: Key | null
  setCurrent: (key: Key | null) => void
  setReady: (ready: boolean) => void
  onProgress?: (ratio: number) => void
  onGalleryReady?: () => void
  onMuralReady?: () => void
  revealZoom?: boolean
}

type RoomProps = Props & {
  onSongChange: (song: Song | null) => void
  view: RefObject<View>
  setHome: (home: boolean) => void
  onHover: HoverChannel['set']
}

function useDestinationFocus(at: string, current: Key | null) {
  const returnTo = useRef('')
  useLayoutEffect(() => {
    if (current) returnTo.current = current
    if (!at || at === 'projects') return
    const id = at === 'home' ? returnTo.current : 'back'
    if (!id) return
    const token = requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(token)
  }, [at, current])
}

function useRoomNavigation(
  { current, view, setCurrent, setReady, setHome }: RoomProps,
  targets: ReturnType<typeof sectionTargets>,
) {
  const at = useCameraFlight({ current, targets, view, initial: 'about', onReady: setReady })
  const active = at === current ? current : null
  const home = at === 'home' && !current
  const inspection = useInspectionHistory(current)
  const exitSection = useCallback(() => setCurrent(null), [setCurrent])

  useDestinationFocus(at, current)
  useOutsideFrame(active && !inspection.inspectedId ? (targets[active].frame ?? null) : null, exitSection)
  useLayoutEffect(() => setHome(home), [home, setHome])
  return { home, active, exitSection, ...inspection }
}

function useGalleryReady(hasPrints: boolean, onGalleryReady?: () => void) {
  const galleryDone = useRef(false)
  const markGalleryReady = useCallback(() => {
    probe.galleryReady = true
    if (galleryDone.current) return
    galleryDone.current = true
    onGalleryReady?.()
  }, [onGalleryReady])
  useEffect(() => {
    if (!hasPrints) markGalleryReady()
  }, [hasPrints, markGalleryReady])
  return markGalleryReady
}

function Room(props: RoomProps) {
  const { data, current, setCurrent, view, selected, select, onHover, onSongChange } = props
  const { onProgress, onGalleryReady, onMuralReady } = props
  const scene = useRoomModel(onProgress)
  const size = useThree((state) => state.size)
  const anchors = useMemo(() => sectionAnchors(scene), [scene])
  const line = useMemo(() => {
    if (!data.gallery) return null
    const prints = dryingLine(scene, data.gallery)
    return prints.length === 4 ? { prints, gallery: data.gallery } : null
  }, [scene, data.gallery])
  const targets = sectionTargets(anchors, size)
  const { active, home, exitSection, inspectedId, openInspect, closeInspect } = useRoomNavigation(
    props,
    targets,
  )
  const markGalleryReady = useGalleryReady(Boolean(line), onGalleryReady)
  useRenderMetrics()

  return (
    <>
      <primitive object={scene} />
      {line && (
        <Gallery
          scene={scene}
          prints={line.prints}
          onReady={markGalleryReady}
          gallery={line.gallery}
          active={active === 'gallery'}
          zoom={targets.gallery.zoom}
          selected={current === 'gallery' ? inspectedId : null}
          onSelect={openInspect}
          onClose={closeInspect}
          low={LOW_QUALITY}
        />
      )}
      <MuralBoard
        anchorPos={targets.about.pos}
        items={data.mural}
        activeMural={active === 'about'}
        muralZoom={targets.about.zoom}
        stageW={size.width}
        stageH={size.height}
        openId={current === 'about' ? inspectedId : null}
        onOpenItem={openInspect}
        onRequestClose={closeInspect}
        onReady={onMuralReady}
      />

      {home && (
        <SceneTargets<Key>
          targets={targets}
          keys={line ? SECTION_KEYS : FIXED_TARGETS}
          view={view}
          onSelect={setCurrent}
          onHover={onHover}
        />
      )}

      <Turntable scene={scene} home={home} view={view} onHover={onHover} onSongChange={onSongChange} />

      {data.projects.length > 0 && (
        <Terminal
          scene={scene}
          projects={data.projects}
          selected={current === 'projects' ? selected : null}
          select={select}
          active={active === 'projects'}
          zoom={targets.projects.zoom}
          onExit={exitSection}
          low={LOW_QUALITY}
        />
      )}

      {active === 'about' && data.about && (
        <Html center position={targets.about.pos} style={{ pointerEvents: 'none' }}>
          <article className="sr-only" aria-label="Sobre Mim">
            <h1>{data.about.name}</h1>
            <p>{data.about.intro}</p>
          </article>
        </Html>
      )}
    </>
  )
}

function useSongNotice() {
  const [song, setSong] = useState<Song | null>(null)
  useEffect(() => {
    if (!song) return
    const timer = window.setTimeout(() => setSong(null), 2500)
    return () => window.clearTimeout(timer)
  }, [song])
  return { song, setSong }
}

export default function PortfolioScene(props: Props) {
  const { song, setSong } = useSongNotice()
  const [home, setHome] = useState(false)
  const hoverRef = useRef<HoverChannel | null>(null)
  if (!hoverRef.current) hoverRef.current = createHoverChannel()
  const hoverChannel = hoverRef.current
  const enabled = home && !props.current
  const { surface, view, redraw, ...tools } = useExploration(enabled)
  useEffect(() => {
    if (!enabled) hoverChannel.set(null)
  }, [enabled, hoverChannel])

  return (
    <>
      <div
        role="status"
        aria-atomic="true"
        className="pointer-events-none absolute bottom-4 left-2 z-20 max-w-[calc(100%-1rem)] font-display text-[13px] leading-snug text-shadow-md touch-layout:bottom-[calc(70px+env(safe-area-inset-bottom))]"
      >
        {song && (
          <>
            <div className="text-foreground">{song.title}</div>
            <div className="text-muted">{song.artist}</div>
          </>
        )}
      </div>
      <StagePlaque channel={hoverChannel} visible={enabled} />
      <div
        ref={surface}
        className="room-view"
        data-explore={enabled}
        data-reveal={props.revealZoom ? 'true' : undefined}
      >
        <Canvas
          onCreated={({ invalidate }) => {
            redraw.current = invalidate
          }}
          orthographic
          flat
          dpr={DPR}
          frameloop="demand"
          gl={{ antialias: !LOW_QUALITY, alpha: false, outputColorSpace: SRGBColorSpace }}
          camera={{ near: 0.01, far: 25, position: [4, 5, 4] }}
        >
          <color attach="background" args={['#080808']} />
          <Suspense fallback={null}>
            <Room
              {...props}
              onSongChange={setSong}
              view={view}
              setHome={setHome}
              onHover={hoverChannel.set}
            />
          </Suspense>
        </Canvas>
      </div>
      {enabled && <ExplorationTools {...tools} />}
    </>
  )
}
