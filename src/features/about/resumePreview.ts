import { canvasContext, paperTexture, wrapCanvasText } from './muralTextures'

// Dimensões A4 em pontos, com duas amostras por ponto para manter a nitidez da miniatura.
const SCALE = 2
const WIDTH = 595 * SCALE
const HEIGHT = 842 * SCALE
const MARGIN = 36 * SCALE
const RIGHT = WIDTH - MARGIN
const CONTENT_WIDTH = RIGHT - MARGIN
const FONT = '"Times New Roman", Tinos, Georgia, serif'

function stripMarkdownInline(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim()
}

function drawSection(ctx: CanvasRenderingContext2D, title: string, y: number) {
  y += 5 * SCALE
  ctx.font = `700 ${12 * SCALE}px ${FONT}`
  ctx.fillText(stripMarkdownInline(title), MARGIN, y)
  y += 3.5 * SCALE
  ctx.strokeStyle = '#111111'
  ctx.lineWidth = 0.8 * SCALE
  ctx.beginPath()
  ctx.moveTo(MARGIN, y)
  ctx.lineTo(RIGHT, y)
  ctx.stroke()
  return y + 12 * SCALE
}

/** As colunas separam instituição e data, ou função e localização. */
function drawPair(ctx: CanvasRenderingContext2D, raw: string, y: number) {
  const heading = raw.startsWith('### ')
  if (heading) y += 2 * SCALE
  const [left, right] = (heading ? raw.slice(4) : raw).split('|').map(stripMarkdownInline)
  ctx.font = heading ? `700 ${10.5 * SCALE}px ${FONT}` : `italic 400 ${10.2 * SCALE}px ${FONT}`
  ctx.fillText(left, MARGIN, y)
  if (right) {
    if (heading) ctx.font = `400 ${10.2 * SCALE}px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillText(right, RIGHT, y)
    ctx.textAlign = 'left'
  }
  return y + 12.6 * SCALE
}

function drawParagraph(ctx: CanvasRenderingContext2D, raw: string, y: number) {
  if (raw.startsWith('- ')) {
    ctx.font = `400 ${10.1 * SCALE}px ${FONT}`
    ctx.fillText('•', MARGIN + 3 * SCALE, y)
    const indent = 12 * SCALE
    return wrapCanvasText(ctx, stripMarkdownInline(raw.slice(2)), {
      x: MARGIN + indent,
      y,
      maxWidth: CONTENT_WIDTH - indent,
      lineHeight: 12.4 * SCALE,
    })
  }

  const bold = raw.match(/^\*\*([^*]+)\*\*\s*(.*)$/)
  let indent = 0
  if (bold) {
    const prefix = bold[1] + ' '
    ctx.font = `700 ${10.3 * SCALE}px ${FONT}`
    ctx.fillText(prefix, MARGIN, y)
    indent = ctx.measureText(prefix).width
  }
  ctx.font = `400 ${10.3 * SCALE}px ${FONT}`
  return wrapCanvasText(ctx, stripMarkdownInline(bold?.[2] ?? raw), {
    x: MARGIN + indent,
    y,
    maxWidth: CONTENT_WIDTH - indent,
    lineHeight: 12.6 * SCALE,
  })
}

function drawBodyLine(ctx: CanvasRenderingContext2D, raw: string, y: number) {
  ctx.textAlign = 'left'
  if (raw.startsWith('## ')) return drawSection(ctx, raw.slice(3), y)
  if (raw.startsWith('### ') || (raw.startsWith('*') && !raw.startsWith('**'))) {
    return drawPair(ctx, raw, y)
  }
  return drawParagraph(ctx, raw, y)
}

/** Reproduz na textura do mural as convenções de títulos e contatos de curriculo.md. */
export function renderResumePreviewTexture(markdown: string, maxAnisotropy: number) {
  const ctx = canvasContext(WIDTH, HEIGHT)
  ctx.fillStyle = '#fbf9f6'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.fillStyle = '#111111'
  ctx.textBaseline = 'alphabetic'

  let y = (32 + 23) * SCALE
  let expectingContacts = false

  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const raw = line.trim()
    if (!raw) continue

    const name = raw.startsWith('# ')
    if (name || (expectingContacts && !raw.startsWith('#'))) {
      expectingContacts = name
      ctx.font = name ? `700 ${21 * SCALE}px ${FONT}` : `400 ${9.6 * SCALE}px ${FONT}`
      ctx.textAlign = 'center'
      ctx.fillText(stripMarkdownInline(name ? raw.slice(2) : raw), WIDTH / 2, y)
      y += 16 * SCALE
      continue
    }

    y = drawBodyLine(ctx, raw, y)
  }

  return paperTexture(ctx, maxAnisotropy)
}
