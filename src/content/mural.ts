import { z } from './zod'

export const MuralPositionSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
})

export const MuralImageSchema = z.object({
  src: z.string().min(1),
  alt: z.string().min(1),
})

export const MuralLinkSchema = z.object({
  label: z.string().min(1),
  url: z.string().url(),
})

export const MuralNoteContentSchema = z
  .object({
    title: z.string().min(1),
    text: z.string().min(1).optional(),
    interests: z.array(z.string().min(1)).min(1).optional(),
    links: z.array(MuralLinkSchema).default([]),
  })
  .refine((note) => Boolean(note.text || note.interests?.length), {
    message: 'Itens do tipo note exigem text ou interests.',
  })

export const MuralResumeContentSchema = z.object({
  title: z.string().min(1),
  markdownUrl: z.string().min(1),
  pdfUrl: z.string().min(1),
})

export const MuralItemSchema = z
  .object({
    id: z.string().min(1),
    type: z.enum(['polaroid', 'resume', 'note']),
    position: MuralPositionSchema,
    rotation: z.number().min(-45).max(45),
    image: MuralImageSchema.nullable(),
    content: z.union([z.string(), MuralNoteContentSchema, MuralResumeContentSchema]),
    caption: z.string().optional(),
  })
  .superRefine((item, ctx) => {
    if (item.type === 'polaroid' && !item.image) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['image'],
        message: 'Itens do tipo polaroid exigem image ({ src, alt }).',
      })
    }
    if (item.type === 'resume' && (typeof item.content !== 'object' || !('markdownUrl' in item.content))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['content'],
        message: 'Itens do tipo resume exigem content ({ title, markdownUrl, pdfUrl }).',
      })
    }
    if (item.type === 'note' && !isMuralNoteContent(item.content)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['content'],
        message: 'Itens do tipo note exigem content ({ title, text/interests, links }).',
      })
    }
  })

export const MuralSchema = z.array(MuralItemSchema).min(1)

export type MuralItem = z.infer<typeof MuralItemSchema>
export type MuralNoteContent = z.infer<typeof MuralNoteContentSchema>
export type MuralResumeContent = z.infer<typeof MuralResumeContentSchema>

export function isMuralNoteContent(content: MuralItem['content']): content is MuralNoteContent {
  return typeof content === 'object' && content !== null && 'links' in content
}

export function parseMural(raw: unknown): MuralItem[] {
  return MuralSchema.parse(raw)
}
