import { readFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { chromium } from 'playwright'
import { marked } from 'marked'

const mdPath = 'public/content/curriculo.md'
const outPath = 'public/curriculo.pdf'

const raw = readFileSync(mdPath, 'utf-8').replace(/\r\n/g, '\n')
const lines = raw.split('\n')

// Mesma lógica do splitMarkdown do seu ResumeSheet
const h1Idx = lines.findIndex((line) => line.startsWith('# '))
let contactIdx = h1Idx + 1
while (contactIdx < lines.length && !lines[contactIdx].trim()) contactIdx++
const hasContact = contactIdx < lines.length && !lines[contactIdx].startsWith('#')
const splitEnd = hasContact ? contactIdx + 1 : h1Idx + 1

const headerMd = h1Idx >= 0 ? lines.slice(h1Idx, splitEnd).join('\n\n') : ''
const bodyMd = h1Idx >= 0 ? lines.slice(splitEnd).join('\n') : raw

// Mesma lógica do splitAtPipe para ### A | B e *C* | *D*
function splitPipeHtml(html) {
  const idx = html.indexOf('|')
  if (idx < 0) return [html, null]
  return [html.slice(0, idx).trimEnd(), html.slice(idx + 1).trimStart()]
}

const renderer = {
  heading({ tokens, depth }) {
    const inner = this.parser.parseInline(tokens)
    if (depth === 1) return `<h1>${inner}</h1>`
    if (depth === 2) return `<h2>${inner}</h2>`
    if (depth === 3) {
      const [left, right] = splitPipeHtml(inner)
      return `<h3><span class="rs-left">${left}</span>${right ? `<span class="rs-right">${right}</span>` : ''}</h3>`
    }
    return `<h${depth}>${inner}</h${depth}>`
  },
  paragraph({ tokens }) {
    const inner = this.parser.parseInline(tokens)
    if (inner.trimStart().startsWith('<em>')) {
      const [left, right] = splitPipeHtml(inner)
      if (right) {
        return `<p class="rs-pair"><span class="rs-left">${left}</span><span class="rs-right">${right}</span></p>`
      }
    }
    return `<p>${inner}</p>`
  },
}

marked.use({ renderer })

const headerHtml = marked.parse(headerMd).replace('<p>', '<p class="rs-contacts">')
const bodyHtml = marked.parse(bodyMd)

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <style>
    @page {
      size: A4;
      margin: 0;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
    }
    .resume-sheet {
      width: 210mm;
      min-height: 297mm;
      padding: 32pt 36pt;
      font-family: "Times New Roman", Tinos, "Liberation Serif", serif;
      /* Aumentei o conteúdo (era 10.3 / 12.6) sem mexer no h1 */
      font-size: 12.0pt;
      line-height: 13.6pt;
      text-align: left;
    }
    .resume-sheet h1 {
      margin: 0;
      font-size: 21pt;
      line-height: 25pt;
      font-weight: 700;
      text-align: center;
    }
    .resume-sheet .rs-contacts {
      margin: 2pt 0 4pt;
      text-align: center;
    }
    .resume-sheet h2 {
      margin: 8pt 0 4pt;
      padding-bottom: 1pt;
      border-bottom: 0.7pt solid #000;
      font-size: 12pt;
      line-height: 14pt;
      font-weight: 700;
      break-after: avoid;
    }
    .resume-sheet h3 {
      margin: 4pt 0 0;
      font-size: inherit;
      line-height: inherit;
      font-weight: 400;
      display: flex;
      justify-content: space-between;
      gap: 12pt;
      break-after: avoid;
    }
    .resume-sheet h3 .rs-left { font-weight: 700; }
    .resume-sheet p { margin: 0; }
    .resume-sheet .rs-pair {
      display: flex;
      justify-content: space-between;
      gap: 12pt;
      font-style: italic;
    }
    .resume-sheet .rs-right { text-align: right; }
    .resume-sheet ul {
      margin: 0;
      padding-left: 12pt;
    }
    .resume-sheet li + li { margin-top: 4pt; }
    .resume-sheet a {
      color: inherit;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <article class="resume-sheet">
    <header>${headerHtml}</header>
    ${bodyHtml}
  </article>
</body>
</html>`

mkdirSync(dirname(outPath), { recursive: true })

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.setContent(html, { waitUntil: 'networkidle' })
await page.pdf({
  path: outPath,
  format: 'A4',
  printBackground: true,
})
await browser.close()

console.log('PDF gerado em:', outPath)
