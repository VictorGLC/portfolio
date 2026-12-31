import { z } from './zod'
import { MuralSchema, type MuralItem } from './mural'

export { isMuralNoteContent } from './mural'
export type { MuralItem, MuralNoteContent, MuralResumeContent } from './mural'

const link = z.object({ label: z.string(), url: z.string().min(1) })
const image = z.object({ src: z.string().min(1), alt: z.string().min(1) })
const galleryImage = image.extend({ cropY: z.number().min(0).max(1).optional() })
const gallerySchema = z.object({
  photos: z.array(galleryImage).length(3),
  negatives: z.array(galleryImage).length(3),
})
const project = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  category: z.string(),
  technologies: z.array(z.string()).optional(),
  media: image.nullable().default(null),
  links: z.array(link).optional(),
})
const aboutSchema = z.object({
  name: z.string().min(1),
  intro: z.string(),
  education: z.string(),
  interests: z.array(z.string()),
  photos: z.array(image).default([]),
  links: z.array(link).default([]),
})

export type Link = z.infer<typeof link>
export type GalleryData = z.infer<typeof gallerySchema>
export type Project = z.infer<typeof project>
export type About = z.infer<typeof aboutSchema>
export type Key = 'projects' | 'about' | 'gallery'
export type Data = {
  projects: Project[]
  about: About | null
  mural: MuralItem[]
  gallery: GalleryData | null
}

async function load<S extends z.ZodType>(key: keyof Data, schema: S): Promise<z.output<S>> {
  const response = await fetch('/content/' + key + '.json', {
    cache: 'no-cache',
    signal: AbortSignal.timeout?.(15000),
  })
  if (!response.ok) throw new Error(key + ': HTTP ' + response.status)
  return schema.parse(await response.json())
}

/** Falhas de rede, sintaxe ou contrato afetam apenas o arquivo correspondente. */
export async function content(): Promise<Data> {
  const [projects, about, mural, gallery] = await Promise.allSettled([
    load('projects', z.array(project).min(1)),
    load('about', aboutSchema),
    load('mural', MuralSchema),
    load('gallery', gallerySchema),
  ])
  return {
    projects: projects.status === 'fulfilled' ? projects.value : [],
    about: about.status === 'fulfilled' ? about.value : null,
    mural: mural.status === 'fulfilled' ? mural.value : [],
    gallery: gallery.status === 'fulfilled' ? gallery.value : null,
  }
}
