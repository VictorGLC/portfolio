import { ZOOM_STEP, type useExploration } from './useExploration'

type Props = Pick<ReturnType<typeof useExploration>, 'changed' | 'pan' | 'togglePan' | 'reset' | 'adjust'>

export function ExplorationTools({ changed, pan, togglePan, reset, adjust }: Props) {
  return (
    <div className="view-tools" role="group" aria-label="Enquadramento da sala">
      <button
        type="button"
        aria-label="Mover em vez de girar"
        aria-pressed={pan}
        title={pan ? 'Ativar rotação' : 'Mover a sala (Shift + arraste)'}
        onClick={togglePan}
      >
        <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" aria-hidden="true">
          <path d="M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3m10-6 3 3-3 3" />
        </svg>
      </button>
      {changed && (
        <>
          <button type="button" aria-label="Restaurar visão geral" title="Visão geral (Esc)" onClick={reset}>
            <svg
              width="17"
              height="17"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Afastar"
            title="Afastar (−)"
            onClick={() => adjust(1 / ZOOM_STEP)}
          >
            −
          </button>
        </>
      )}
      <button type="button" aria-label="Aproximar" title="Aproximar (+)" onClick={() => adjust(ZOOM_STEP)}>
        +
      </button>
    </div>
  )
}
