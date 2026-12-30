import { z } from 'zod'
import { parseMural, type MuralItem } from './mural'

export { isMuralNoteContent } from './mural'
export type { MuralItem, MuralNoteContent, MuralResumeContent } from './mural'
export type Link = { label: string; url: string }
type Image = { src: string; alt: string }

const galleryImage = z.object({
  src: z.string().min(1),
  alt: z.string().min(1),
  cropY: z.number().min(0).max(1).optional(),
})
const gallerySchema = z.object({
  photos: z.array(galleryImage).length(3),
  negatives: z.array(galleryImage).length(3),
})
export type GalleryData = z.infer<typeof gallerySchema>

export type Project = {
  id: string
  title: string
  description: string
  category: string
  technologies?: string[]
  media: Image | null
  links?: Link[]
}
export type About = {
  name: string
  intro: string
  education: string
  interests: string[]
  photos: Image[]
  links: Link[]
}
export type Key = 'projects' | 'about' | 'gallery'
export type Data = { projects: Project[]; about: About; mural: MuralItem[]; gallery: GalleryData }

export async function content(): Promise<Data> {
  const [projects, about, muralRaw, galleryRaw] = await Promise.all(
    ['projects', 'about', 'mural', 'gallery'].map(async (key) => {
      const r = await fetch('/content/' + key + '.json', { cache: 'no-cache' })
      if (!r.ok) throw Error(key)
      return r.json()
    }),
  )
  if (!Array.isArray(projects) || !projects.length || !about.name) {
    throw Error('Conteúdo indisponível')
  }
  const mural = parseMural(muralRaw)
  const gallery = gallerySchema.parse(galleryRaw)
  return { projects, about, mural, gallery }
}
