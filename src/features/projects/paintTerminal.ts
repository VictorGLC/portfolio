import { terminalMetrics, terminalScroll, type Hit, type Layout, type TerminalView } from './terminalLayout'
export {
  glassWidth,
  glassHeight,
  type Hit,
  type Layout,
  type TerminalView,
  type Action,
} from './terminalLayout'

const INK = '#00e5a2'
const PAPER = '#0b1a1d'

function splitWord(ctx: CanvasRenderingContext2D, word: string, width: number) {
  const chunks: string[] = []
  let line = ''
  for (const char of word) {
    if (ctx.measureText(line + char).width > width) {
      chunks.push(line)
      line = ''
    }
    line += char
  }
  return { chunks, line }
}

function wrapParagraph(ctx: CanvasRenderingContext2D, paragraph: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of paragraph.trim().split(/\s+/)) {
    const next = line ? line + ' ' + word : word
    if (ctx.measureText(next).width <= width) {
      line = next
      continue
    }
    if (line) lines.push(line)
    const split = splitWord(ctx, word, width)
    lines.push(...split.chunks)
    line = split.line
  }
  lines.push(line)
  return lines
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  return text.split('\n').flatMap((paragraph) => wrapParagraph(ctx, paragraph, width))
}

function wrapTags(ctx: CanvasRenderingContext2D, tags: string[], width: number) {
  const lines: string[] = []
  let line = ''
  for (const tag of tags) {
    const token = `[${tag}]`
    const next = line ? line + ' ' + token : token
    if (ctx.measureText(next).width <= width) {
      line = next
      continue
    }
    if (line) lines.push(line)
    if (ctx.measureText(token).width <= width) {
      line = token
    } else {
      const wrapped = wrap(ctx, token, width)
      lines.push(...wrapped.slice(0, -1))
      line = wrapped[wrapped.length - 1] ?? ''
    }
  }
  if (line) lines.push(line)
  return lines
}

type Metrics = ReturnType<typeof terminalMetrics>

function createPainter(canvas: HTMLCanvasElement, metrics: Metrics) {
  const { w, h, font, line } = metrics
  const ctx = canvas.getContext('2d')!
  const px = canvas.width / w
  ctx.setTransform(px, 0, 0, canvas.height / h, 0, 0)
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, w, h)
  const haze = ctx.createRadialGradient(w * 0.52, h * 0.48, 0, w * 0.52, h * 0.48, w * 0.62)
  haze.addColorStop(0, '#132a2c')
  haze.addColorStop(0.78, '#0d1f22')
  haze.addColorStop(1, '#061416')
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, w, h)
  ctx.font = 'bold ' + font + 'px "Courier New", monospace'
  ctx.textBaseline = 'middle'
  const cell = ctx.measureText('M').width
  function print(value: string, x: number, y: number, color = INK) {
    ctx.fillStyle = color
    ctx.shadowBlur = color === PAPER ? 0 : px * font * 0.14
    ctx.shadowColor = '#00f49a60'
    ctx.fillText(value, Math.round(x), Math.round(y))
    ctx.shadowBlur = 0
  }
  function inverse(value: string, x: number, y: number) {
    const length = ctx.measureText(value).width + cell * 1.4
    ctx.fillStyle = INK
    ctx.fillRect(x, y, length, line)
    print(value, x + cell * 0.7, y + line / 2 + 1, PAPER)
    return length
  }
  return { ctx, cell, px, print, inverse, metrics }
}

type Painter = ReturnType<typeof createPainter>
function drawHeading({ ctx, inverse, print, cell, metrics }: Painter, view: TerminalView) {
  const { w, pad, top, line } = metrics
  const headingWidth = inverse(view.heading, pad, top)
  const count =
    view.count > 1 ? String(view.index + 1).padStart(2, '0') + '/' + String(view.count).padStart(2, '0') : ''
  const end = w - pad - ctx.measureText(count).width
  ctx.fillStyle = INK
  ctx.fillRect(pad + headingWidth, top + line - 2, end - pad - headingWidth - (count ? cell : 0), 1.5)
  if (count) print(count, end, top + line / 2)
}

/** Mede as linhas antes do recorte para que o foco revele a ação inteira quando couber. */
function measureBody({ ctx, cell, metrics }: Painter, view: TerminalView) {
  const { line, pad, usable, font } = metrics
  const lines: { text: string; y: number; x: number; color: string; justify?: number }[] = []
  const items: (Hit & { lines: string[] })[] = []
  const maxWidth = usable - cell
  let y = 0
  function paragraph(value: string, color: string, gap: number, justify = false) {
    for (const block of value.split('\n')) {
      const wrapped = wrapParagraph(ctx, block, maxWidth)
      wrapped.forEach((text, i) => {
        const isLast = i === wrapped.length - 1
        lines.push({
          text,
          x: pad,
          y: y + line / 2,
          color,
          justify: justify && !isLast ? maxWidth : undefined,
        })
        y += line
      })
    }
    y += gap
  }
  const project = view.project
  if (project) {
    paragraph(project.title, '#7affcc', line * 0.22)
    if (project.category) paragraph(project.category, '#63b9a0', line * 0.55)
    paragraph(project.description, INK, line * 0.45, true)
    if (project.technologies?.length) {
      for (const text of wrapTags(ctx, project.technologies, maxWidth)) {
        lines.push({ text, x: pad, y: y + line / 2, color: '#70d9ba' })
        y += line
      }
      y += line * 0.45
    }
  }
  const indent = cell * 2
  for (const row of view.rows) {
    const texts = wrap(ctx, row.label, usable - indent - cell)
    const rowH = Math.max(44, texts.length * line + font * 0.3)
    items.push({ id: row.id, x: pad - 3, y, w: usable, h: rowH, lines: texts })
    y += rowH
  }
  return { lines, items, indent, contentHeight: y }
}

function printJustified(
  { ctx, print }: Painter,
  value: string,
  x: number,
  y: number,
  width: number,
  color: string,
) {
  const words = value.split(' ').filter(Boolean)
  if (words.length <= 1) {
    print(value, x, y, color)
    return
  }
  const wordsWidth = words.reduce((sum, word) => sum + ctx.measureText(word).width, 0)
  const gap = (width - wordsWidth) / (words.length - 1)
  let cursor = x
  for (const word of words) {
    print(word, cursor, y, color)
    cursor += ctx.measureText(word).width + gap
  }
}

function drawLines(
  painter: Painter,
  lines: { text: string; y: number; x: number; color: string; justify?: number }[],
  offset: number,
) {
  const { first, bottom, line } = painter.metrics
  for (const entry of lines) {
    const y = offset + entry.y
    if (y < first - line || y > bottom + line) continue
    if (entry.justify) printJustified(painter, entry.text, entry.x, y, entry.justify, entry.color)
    else painter.print(entry.text, entry.x, y, entry.color)
  }
}

type PaintState = { scroll: number; active: string; reveal: boolean }
function drawBody(painter: Painter, view: TerminalView, state: PaintState) {
  const { ctx, print, metrics } = painter
  const { pad, first, usable, bottom, line, w } = metrics
  const { lines, items, indent, contentHeight } = measureBody(painter, view)
  const { active, reveal } = state
  const hits: Hit[] = []
  const selected = reveal ? items.find((item) => item.id === active) : undefined
  const { scroll, maxScroll } = terminalScroll(
    state.scroll,
    { contentHeight, visibleHeight: bottom - first },
    selected,
  )
  ctx.save()
  ctx.beginPath()
  ctx.rect(pad - 5, first, usable + 10, bottom - first)
  ctx.clip()
  const offset = first - scroll
  drawLines(painter, lines, offset)
  for (const row of items) {
    const rowY = row.y + offset
    if (rowY >= bottom || rowY + row.h <= first) continue
    hits.push({ ...row, y: rowY })
    const mid = rowY + (row.h - (row.lines.length - 1) * line) / 2
    if (active === row.id) print('>', pad, mid, '#89ffd4')
    row.lines.forEach((value, j) =>
      print(value, pad + indent, mid + j * line, active === row.id ? '#5effbe' : INK),
    )
  }
  ctx.restore()
  if (maxScroll) {
    const bar = bottom - first
    const thumb = Math.max(14, (bar * bar) / contentHeight)
    ctx.fillStyle = '#165147'
    ctx.fillRect(w - pad + 1, first, 2, bar)
    ctx.fillStyle = INK
    ctx.fillRect(w - pad + 1, first + ((bar - thumb) * scroll) / maxScroll, 2, thumb)
  }

  return { scroll, maxScroll, hits }
}

function drawFooter({ ctx, metrics, cell, print, inverse }: Painter, view: TerminalView, active: string) {
  const { w, usable, pad, bottom, footH, line } = metrics
  const hits: Hit[] = []
  for (const action of view.footer) {
    const previous = action.id === 'prev'
    const next = action.id === 'next'
    const span = previous || next ? Math.max(48, 5 * cell) : Math.min(usable, 11 * cell)
    const left = previous ? pad : next ? w - pad - span : (w - span) / 2
    const label = previous ? '[←]' : next ? '[→]' : action.id === 'list' ? 'Lista' : 'Abrir'
    hits.push({ id: action.id, x: left, y: bottom, w: span, h: footH })
    const x = left + (span - ctx.measureText(label).width) / 2
    if (action.id === active) inverse(label, x - cell * 0.7, bottom + (footH - line) / 2)
    else print(label, x, bottom + footH / 2, '#60ceb0')
  }
  return hits
}

/** Desenha sob demanda e devolve as áreas interativas em pixels CSS do vidro. */
export function drawTerminal(
  canvas: HTMLCanvasElement,
  view: TerminalView,
  state: PaintState & { width: number; height: number },
): Layout {
  const metrics = terminalMetrics(state)
  const { first, bottom, font, w } = metrics
  const painter = createPainter(canvas, metrics)
  const { ctx, px } = painter
  drawHeading(painter, view)
  const { hits, scroll, maxScroll } = drawBody(painter, view, state)
  hits.push(...drawFooter(painter, view, state.active))
  // Linhas de varredura fixas e muito leves. O CRT pode ficar em repouso.
  ctx.fillStyle = 'rgba(0, 8, 12, .09)'
  for (let j = 0; j < canvas.height; j += 4) ctx.fillRect(0, j / px, w, 1 / px)
  return { hits, top: first, bottom, maxScroll, font, scroll }
}
