import type { Project } from '../../content'
import type { Action, TerminalView } from './terminalLayout'

export type ProjectNav = {
  projects: Project[]
  selected: string | null
  select: (id: string | null) => void
}

/** Compartilha ações e seleção circular entre o monitor, o teclado e a versão HTML. */
export function projectView(
  { projects, selected, select }: ProjectNav,
  cursor: number,
  highlight: (i: number) => void,
): TerminalView {
  const count = projects.length
  const project = projects.find((project) => project.id === selected)
  const index = project ? projects.indexOf(project) : Math.min(cursor, count - 1)
  const rows: Action[] = project
    ? (project.links ?? [])
        .filter((l) => /^https?:\/\//i.test(l.url))
        .map((l, i) => ({
          id: 'link-' + i,
          label: l.label + ' ↗',
          href: l.url,
        }))
    : projects.map((project, i) => ({
        id: 'item-' + i,
        label: i + 1 + '. ' + project.title,
        run: () => select(project.id),
      }))
  function step(dir: number) {
    const i = (index + dir + count) % count
    if (project) select(projects[i].id)
    else highlight(i)
  }
  const footer: Action[] = []
  if (count > 1) footer.push({ id: 'prev', label: '← Anterior', run: () => step(-1) })
  if (project) footer.push({ id: 'list', label: 'Lista', run: () => select(null) })
  else footer.push({ id: 'open', label: 'Abrir', run: rows[index].run })
  if (count > 1) footer.push({ id: 'next', label: 'Próximo →', run: () => step(1) })
  return { heading: 'PROJETOS', index, count, project, rows, footer }
}

// No WebGL, leitores de tela e teclado usam estes controles. Os pixels vêm do CRT.
export function ProjectMenu({ view, accessible = false }: { view: TerminalView; accessible?: boolean }) {
  const project = view.project
  function control(action: Action) {
    return action.href ? (
      <a key={action.id} data-action={action.id} href={action.href} target="_blank" rel="noopener noreferrer">
        {action.label}
      </a>
    ) : (
      <button key={action.id} data-action={action.id} type="button" onClick={action.run}>
        {action.label}
      </button>
    )
  }
  return (
    <article className={accessible ? 'sr-only' : 'terminal-fallback'} aria-label="Projetos" tabIndex={-1}>
      <h1 aria-live="polite">{project ? project.title : view.heading}</h1>
      {project && (
        <>
          <p>{project.category}</p>
          <p>{project.description}</p>
          {project.technologies && project.technologies.length > 0 && (
            <p className="terminal-tech">{project.technologies.join(' · ')}</p>
          )}
        </>
      )}
      <nav aria-label={project ? 'Links do projeto' : 'Lista de projetos'}>{view.rows.map(control)}</nav>
      <footer>{view.footer.filter((action) => action.id !== 'open').map(control)}</footer>
    </article>
  )
}
