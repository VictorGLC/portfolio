import { Children, isValidElement, memo, useMemo, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'

/** Separa as colunas na primeira barra vertical e preserva os elementos formatados. */
function splitAtPipe(children: ReactNode): [ReactNode[], ReactNode[] | null] {
  const nodes = Children.toArray(children)
  const index = nodes.findIndex((node) => typeof node === 'string' && node.includes('|'))
  if (index < 0) return [nodes, null]
  const text = nodes[index] as string
  const [before, ...after] = text.split('|')
  return [
    [...nodes.slice(0, index), before.trimEnd()],
    [after.join('|').trimStart(), ...nodes.slice(index + 1)],
  ]
}

const bodyComponents: Components = {
  h1: () => null,
  h2: ({ children }) => <h2>{children}</h2>,
  h3: ({ children }) => {
    const [left, right] = splitAtPipe(children)
    return (
      <h3>
        <span className="rs-left">{left}</span>
        {right && <span className="rs-right">{right}</span>}
      </h3>
    )
  },
  p: ({ children }) => {
    const nodes = Children.toArray(children)
    const first = nodes[0]
    if (isValidElement(first) && first.type === 'em') {
      const [left, right] = splitAtPipe(children)
      if (right) {
        return (
          <p className="rs-pair">
            <span className="rs-left">{left}</span>
            <span className="rs-right">{right}</span>
          </p>
        )
      }
    }
    return <p>{children}</p>
  },
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
}

const headerComponents: Components = {
  h1: ({ children }) => <h1>{children}</h1>,
  p: ({ children }) => <p className="rs-contacts">{children}</p>,
  a: bodyComponents.a,
}

/** O título principal e a linha de contatos formam o cabeçalho de curriculo.md. */
function splitMarkdown(raw: string) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const h1 = lines.findIndex((line) => line.startsWith('# '))
  if (h1 < 0) return { header: '', body: raw }
  let contact = h1 + 1
  while (contact < lines.length && !lines[contact].trim()) contact++
  const hasContact = contact < lines.length && !lines[contact].startsWith('#')
  const end = hasContact ? contact + 1 : h1 + 1
  return {
    header: lines.slice(h1, end).join('\n\n'),
    body: lines.slice(end).join('\n'),
  }
}

function ResumeSheet({ markdown, title }: { markdown?: string; title: string }) {
  const parts = useMemo(() => (markdown ? splitMarkdown(markdown) : null), [markdown])

  return (
    <div className="resume-wrap">
      <article className="resume-sheet" aria-label={title}>
        {markdown === undefined && <p>Carregando currículo…</p>}
        {markdown === '' && <p>Não foi possível carregar o currículo. Use o botão “Abrir PDF”.</p>}
        {parts && (
          <>
            <header>
              <ReactMarkdown components={headerComponents}>{parts.header}</ReactMarkdown>
            </header>
            <ReactMarkdown components={bodyComponents}>{parts.body}</ReactMarkdown>
          </>
        )}
      </article>
    </div>
  )
}

export default memo(ResumeSheet)
