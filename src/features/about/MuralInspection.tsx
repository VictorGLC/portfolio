import { ExternalLink } from '../../shared/ui/ExternalLink'
import { Activity, lazy, Suspense, type CSSProperties } from 'react'
import { Html } from '@react-three/drei/web/Html.js'
import {
  isMuralNoteContent,
  type MuralItem,
  type MuralNoteContent,
  type MuralResumeContent,
} from '../../content'
import { Inspection } from '../inspection/Inspection'
import {
  POLAROID_BORDER_SIDE,
  POLAROID_BORDER_BOTTOM,
  polaroidDimensions,
  projectedItem,
} from './muralGeometry'
import { itemAccessibleLabel } from './MuralInteraction'
import type { MuralCard } from './useMuralCards'

const ResumeSheet = lazy(() => import('./ResumeSheet'))

function ResumeDocument({ content, markdown }: { content: MuralResumeContent; markdown?: string }) {
  return (
    <>
      <ExternalLink
        className="resume-pdf-btn absolute top-[52px] left-[calc(100%+8px)] z-[5] inline-flex h-[44px] w-max items-center border border-solid border-foreground/28 bg-[rgba(18,16,17,0.92)] px-[14px] text-[12px] tracking-[.04em] text-foreground no-underline"
        href={content.pdfUrl}
      >
        Abrir PDF ↗
      </ExternalLink>
      <div className="resume-scroll size-full touch-pan-y overflow-y-auto overscroll-contain bg-white shadow-[0_22px_54px_rgb(0_0_0_/_0.58)]">
        <Suspense fallback={null}>
          <ResumeSheet markdown={markdown} title={content.title} />
        </Suspense>
      </div>
    </>
  )
}

function Polaroid({ item, aspect }: { item: MuralItem; aspect: number }) {
  if (!item.image) return null
  const { cardW } = polaroidDimensions(aspect)
  const padSide = (POLAROID_BORDER_SIDE / cardW) * 100
  const padBottom = (POLAROID_BORDER_BOTTOM / cardW) * 100

  return (
    <figure
      className="polaroid-inspect-card [container-type:inline-size] relative size-full bg-[#f6f3ee] shadow-[0_22px_54px_rgb(0_0_0_/_0.58)]"
      style={
        {
          padding: `${padSide}% ${padSide}% ${padBottom}%`,
          '--band-ratio': POLAROID_BORDER_BOTTOM / cardW,
          '--side-ratio': POLAROID_BORDER_SIDE / cardW,
        } as CSSProperties
      }
    >
      <img
        src={item.image.src}
        alt={item.image.alt}
        className="polaroid-inspect-img block size-full object-cover"
        decoding="async"
      />
      {item.caption && <figcaption className="polaroid-inspect-caption">{item.caption}</figcaption>}
    </figure>
  )
}

function StickyNote({ content }: { content: MuralNoteContent }) {
  const paragraphs =
    content.text
      ?.split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean) ?? []
  return (
    <article
      className="sticky-inspect-card [container-type:inline-size] flex size-full flex-col overflow-y-auto text-[#241811] shadow-[0_22px_54px_rgb(0_0_0_/_0.58)]"
      aria-label={content.title}
    >
      <div
        className="sticky-glue h-[10.15cqw] min-h-0 flex-none bg-[rgba(120,82,28,0.07)]"
        aria-hidden="true"
      />
      <div className="sticky-content flex flex-1 flex-col gap-0 p-[2.2cqw_7.4cqw_6cqw]">
        <h2>{content.title}</h2>
        {paragraphs.length > 0 && (
          <div className="sticky-text">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        )}
        {content.interests && content.interests.length > 0 && (
          <ul className="sticky-interests">
            {content.interests.map((interest) => (
              <li key={interest}>{interest}</li>
            ))}
          </ul>
        )}
        {content.links.length > 0 && (
          <nav className="sticky-links" aria-label="Links pessoais">
            {content.links.map((link) => (
              <ExternalLink key={link.url} href={link.url}>
                {link.label} ↗
              </ExternalLink>
            ))}
          </nav>
        )}
      </div>
    </article>
  )
}

function InspectionContent({ card }: { card: MuralCard }) {
  const { item, aspect, markdown } = card
  if (item.type === 'polaroid') return <Polaroid item={item} aspect={aspect} />
  if (typeof item.content !== 'object') return null
  if (item.type === 'resume' && 'markdownUrl' in item.content) {
    return <ResumeDocument content={item.content} markdown={markdown} />
  }
  if (item.type === 'note' && isMuralNoteContent(item.content)) return <StickyNote content={item.content} />
  return null
}

type MuralInspectionProps = {
  cards: MuralCard[]
  stageW: number
  stageH: number
  muralZoom: number
  activeId: string | null
  openId: string | null
  onRequestClose: () => void
  onReturn: () => void
}

export function MuralInspection({
  cards,
  stageW,
  stageH,
  muralZoom,
  activeId,
  openId,
  onRequestClose,
  onReturn,
}: MuralInspectionProps) {
  return (
    <Html fullscreen calculatePosition={() => [stageW / 2, stageH / 2]} style={{ pointerEvents: 'none' }}>
      {/* Preparar o Markdown fora do clique, sem expor controles ocultos ao teclado. */}
      {cards.map((card) => {
        const { item, aspect } = card
        const visible = activeId === item.id
        if (!visible && item.type !== 'resume') return null
        return (
          <Activity key={item.id} mode={visible ? 'visible' : 'hidden'}>
            <Inspection
              kind={item.type}
              label={itemAccessibleLabel(item)}
              origin={projectedItem(item, aspect, muralZoom)}
              stageW={stageW}
              stageH={stageH}
              open={openId === item.id}
              active={visible}
              onReturn={onReturn}
              onClose={onRequestClose}
            >
              <InspectionContent card={card} />
            </Inspection>
          </Activity>
        )
      })}
    </Html>
  )
}
