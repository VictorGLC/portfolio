export type Origin = { x: number; y: number; width: number; height: number; angle: number }

export type Kind = 'resume' | 'note' | 'polaroid' | 'print' | 'film'
type Stage = { width: number; height: number }

/** Ajusta o objeto ao espaço da cena, reservando a barra de controles do currículo. */
export function inspectionSize(kind: Kind, origin: Origin, { width: stageW, height: stageH }: Stage) {
  if (kind === 'resume') {
    // O leitor recorta a folha verticalmente. A largura define o tamanho do texto.
    const compact = stageW < 1168
    return {
      width: compact ? Math.min(stageW, 900) : Math.min(stageW - 268, 900),
      height: compact ? stageH - 56 : stageH * 0.94,
      compact,
    }
  }
  const note = kind === 'note'
  const width = Math.min(stageW * 0.86, note ? 420 : 560)
  const height = kind === 'film' ? stageH * 0.82 : Math.min(stageH * 0.78, note ? 510 : 500)
  const scale = Math.min(width / origin.width, height / origin.height)
  return { width: origin.width * scale, height: origin.height * scale, compact: false }
}

/** Converte o centro do objeto girado para a origem CSS no meio da borda superior. */
export function inspectionPlacement(kind: Kind, origin: Origin, stage: Stage) {
  const { width: endW, height: endH, compact } = inspectionSize(kind, origin, stage)
  const top = compact ? 56 : (stage.height - endH) / 2
  const { x, y, width, height, angle } = origin
  const radians = angle * (Math.PI / 180)
  const dx = x + (Math.sin(radians) * height) / 2
  const dy = stage.height / 2 + y - (Math.cos(radians) * height) / 2 - top
  const start = `translate(${dx}px,${dy}px) rotate(${angle}deg) scale(${width / endW})`
  return { endW, endH, compact, top, start, paperH: (endW * height) / width }
}
