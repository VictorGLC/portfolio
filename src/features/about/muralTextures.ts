import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, type Texture } from 'three'
import type { MuralNoteContent } from '../../content'
import { NOTE_H, NOTE_W } from './muralGeometry'

export function canvasContext(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível criar o canvas do mural.')
  return context
}

/** Aplica a mesma filtragem às fotos e aos papéis para preservar detalhes em ângulo. */
export function configureTexture(texture: Texture, maxAnisotropy: number) {
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = maxAnisotropy
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
}

export function paperTexture(ctx: CanvasRenderingContext2D, maxAnisotropy: number) {
  const texture = new CanvasTexture(ctx.canvas)
  configureTexture(texture, maxAnisotropy)
  return texture
}

export function createDropShadowTexture(): CanvasTexture {
  const size = 128
  const ctx = canvasContext(size, size)
  ctx.fillStyle = 'rgba(14, 4, 6, 0.52)'
  ctx.filter = 'blur(8px)'
  ctx.fillRect(14, 14, size - 28, size - 28)
  return new CanvasTexture(ctx.canvas)
}

/** Desenha as linhas e devolve a coordenada vertical livre para o próximo bloco. */
export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  layout: { x: number; y: number; maxWidth: number; lineHeight: number },
): number {
  const { x, maxWidth, lineHeight } = layout
  let { y } = layout
  const words = text.split(/\s+/).filter(Boolean)
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width > maxWidth && line) {
      ctx.fillText(line, x, y)
      line = word
      y += lineHeight
    } else {
      line = candidate
    }
  }
  if (line) {
    ctx.fillText(line, x, y)
    y += lineHeight
  }
  return y
}

export function renderPolaroidCaptionTexture(
  caption: string,
  bandAspect: number,
  maxAnisotropy: number,
): CanvasTexture {
  const H = 96
  const W = Math.max(128, Math.round(H * bandAspect))
  const ctx = canvasContext(W, H)
  const captionColor =
    getComputedStyle(document.documentElement).getPropertyValue('--polaroid-caption-color').trim() ||
    '#1c1410'

  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = captionColor
  ctx.font = '500 46px "Caveat", Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(caption, W / 2, H / 2, W - 16)
  return paperTexture(ctx, maxAnisotropy)
}

export function renderStickyNoteTexture(note: MuralNoteContent, maxAnisotropy: number): CanvasTexture {
  const W = 512
  const H = Math.round(W * (NOTE_H / NOTE_W))
  const ctx = canvasContext(W, H)
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, '#ebd08e')
  grad.addColorStop(0.11, '#e4c379')
  grad.addColorStop(1, '#d6b062')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Faixa de cola proporcional à largura (52px de 512px)
  ctx.fillStyle = 'rgba(120, 82, 28, 0.07)'
  ctx.fillRect(0, 0, W, 52)

  const pad = 38
  ctx.textBaseline = 'top'
  let y = 63
  ctx.fillStyle = '#241811'
  ctx.font = '700 30px Georgia, "Times New Roman", serif'
  ctx.fillText(note.title, pad, y)

  y += 42
  ctx.strokeStyle = 'rgba(60, 34, 20, 0.28)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(pad, y)
  ctx.lineTo(W - pad, y)
  ctx.stroke()

  y += 20
  if (note.text) {
    ctx.font = '500 20px ui-monospace, "JetBrains Mono", Consolas, monospace'
    ctx.fillStyle = '#261a14'
    for (const paragraph of note.text.split(/\n+/)) {
      const trimmed = paragraph.trim()
      if (!trimmed) continue
      y = wrapCanvasText(ctx, trimmed, { x: pad, y, maxWidth: W - 2 * pad, lineHeight: 29 })
      y += 10
    }
  }

  if (note.interests && note.interests.length > 0) {
    ctx.font = '500 22px ui-monospace, "JetBrains Mono", Consolas, monospace'
    for (const interest of note.interests.slice(0, 5)) {
      ctx.fillStyle = '#7a2020'
      ctx.fillText('·', pad, y)
      ctx.fillStyle = '#261a14'
      ctx.fillText(interest, pad + 18, y)
      y += 34
    }
  }

  if (note.links.length > 0) {
    y += 14
    ctx.font = '600 20px ui-monospace, "JetBrains Mono", Consolas, monospace'
    ctx.fillStyle = '#5e1919'
    const labels = note.links.map((l) => `${l.label} ↗`).join('   ')
    wrapCanvasText(ctx, labels, { x: pad, y, maxWidth: W - 2 * pad, lineHeight: 28 })
  }
  return paperTexture(ctx, maxAnisotropy)
}
