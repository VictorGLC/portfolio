import type { Key } from '../../content'

export const sections = [
  { key: 'about', label: 'Sobre mim', object: 'Mural' },
  { key: 'projects', label: 'Projetos', object: 'Computador' },
  { key: 'gallery', label: 'Galeria', object: 'Varal' },
] as const

export function parseRoute(pathname: string): Key | null {
  const clean = pathname.replace(/\/+$/, '')
  return sections.find((section) => '/' + section.key === clean)?.key ?? null
}

export function routePath(key: Key | null) {
  return '/' + (key ?? '')
}
