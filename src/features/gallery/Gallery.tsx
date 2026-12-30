import type { CSSProperties } from 'react'
import { Inspection } from '../inspection/Inspection'
import { Html } from '@react-three/drei/web/Html.js'
import { useThree } from '@react-three/fiber'
import type { Object3D } from 'three'
import type { GalleryData } from '../../content'
import { printBounds, printOrigin, lineCenter, type Print } from './dryingLine'
import { useGalleryMeshes, useGallerySelection } from './useGallery'
import { PRINT_SAFELIGHT, FILM_SAFELIGHT, toHex } from './printAtlas'

export { dryingLine, lineCenter, lineHeight, lineWidth } from './dryingLine'

function GalleryFigure({ piece, index, gallery }: { piece: Print; index: number; gallery: GalleryData }) {
  if (piece.image)
    return (
      <figure
        className="line-print relative isolate size-full bg-[#f6f3ee] p-[9.533%_6.031%_11.868%] shadow-[0_22px_54px_rgb(0_0_0_/_0.58)]"
        style={{ '--safelight': toHex(PRINT_SAFELIGHT[index] ?? PRINT_SAFELIGHT[1]) } as CSSProperties}
      >
        <img
          src={piece.image.src}
          alt={piece.image.alt}
          decoding="async"
          style={{ objectPosition: '50% ' + (piece.image.cropY ?? 0.5) * 100 + '%' }}
        />
        <span
          className="line-safelight pointer-events-none absolute inset-0 z-[2] bg-[var(--safelight,#e8a2a8)] opacity-0 mix-blend-multiply"
          aria-hidden="true"
        />
      </figure>
    )
  return (
    <figure
      className="line-film relative isolate grid size-full grid-rows-[repeat(3,24.49%)] gap-y-[6.12%] bg-[#520b14] px-[12.73%] shadow-[0_22px_54px_rgb(0_0_0_/_0.58)]"
      style={{ '--safelight': toHex(FILM_SAFELIGHT) } as CSSProperties}
    >
      {gallery.negatives.map((photo) => (
        <div
          key={photo.src}
          className="line-frame relative top-[41.67%] min-h-0 overflow-hidden"
          style={{ '--crop': `50% ${(photo.cropY ?? 0.5) * 100}%` } as CSSProperties}
        >
          <img src={photo.src} alt={photo.alt} />
          <span
            className="line-negative absolute inset-0 bg-cover opacity-0"
            aria-hidden="true"
            style={{ backgroundImage: `url("${photo.src}")` }}
          />
        </div>
      ))}
      <span
        className="line-safelight pointer-events-none absolute inset-0 z-[2] bg-[var(--safelight,#e8a2a8)] opacity-0 mix-blend-multiply"
        aria-hidden="true"
      />
    </figure>
  )
}

function PrintTarget({
  piece,
  zoom,
  label,
  onSelect,
}: {
  piece: Print
  zoom: number
  label: string
  onSelect: (id: string) => void
}) {
  const { width, height, pos } = printBounds(piece, zoom)
  return (
    <Html center position={pos}>
      <button
        type="button"
        className="target line-item"
        id={'gallery-' + piece.id}
        style={{ width: Math.max(44, width), height: Math.max(44, height) }}
        aria-label={'Ampliar — ' + label}
        onClick={() => onSelect(piece.id)}
      >
        <svg
          width={width + 12}
          height={height + 12}
          viewBox={[-6, -6, width + 12, height + 12].join(' ')}
          aria-hidden="true"
        >
          <polygon
            points={[0, 0, width, 0, width, height, 0, height].join(' ')}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </button>
    </Html>
  )
}

export function Gallery({
  scene,
  prints,
  gallery,
  active,
  zoom,
  selected,
  onSelect,
  onClose,
  onReady,
  low,
}: {
  scene: Object3D
  prints: Print[]
  gallery: GalleryData
  active: boolean
  zoom: number
  selected: string | null
  onSelect: (id: string) => void
  onClose: () => void
  onReady: () => void
  low: boolean
}) {
  const size = useThree((state) => state.size)
  const { inspectId, onReturn } = useGallerySelection(active, selected)
  const atlas = useGalleryMeshes({ scene, prints, gallery, low }, inspectId)
  const piece = inspectId ? prints.find((p) => p.id === inspectId) : undefined
  const labelFor = (p: Print) =>
    p.image?.alt ?? 'Tira de filme — ' + gallery.negatives.map((photo) => photo.alt).join(', ')
  return (
    <>
      {atlas && (
        <mesh geometry={atlas.geometry} onAfterRender={onReady}>
          <meshBasicMaterial map={atlas.texture} toneMapped={false} />
        </mesh>
      )}
      {active && piece && (
        <Html
          position={lineCenter}
          fullscreen
          calculatePosition={(_el, _camera, size) => [size.width / 2, size.height / 2]}
          style={{ pointerEvents: 'none' }}
        >
          <Inspection
            key={piece.id}
            kind={piece.image ? 'print' : 'film'}
            label={labelFor(piece)}
            origin={printOrigin(piece, zoom)}
            stageW={size.width}
            stageH={size.height}
            open={selected === piece.id}
            onReturn={onReturn}
            onClose={onClose}
          >
            <GalleryFigure piece={piece} index={prints.indexOf(piece)} gallery={gallery} />
          </Inspection>
        </Html>
      )}
      {active &&
        !inspectId &&
        prints.map((piece) => (
          <PrintTarget key={piece.id} piece={piece} zoom={zoom} label={labelFor(piece)} onSelect={onSelect} />
        ))}
    </>
  )
}
