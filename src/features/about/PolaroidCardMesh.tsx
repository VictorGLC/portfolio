import { useEffect, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { TextureLoader, type CanvasTexture, type Texture } from 'three'
import type { MuralItem } from '../../content'
import { POLAROID_BORDER_BOTTOM, polaroidDimensions } from './muralGeometry'
import { configureTexture, renderPolaroidCaptionTexture } from './muralTextures'

type PhotoProps = {
  item: MuralItem
  maxAnisotropy: number
  onAspect: (id: string, aspect: number) => void
  onSettled?: (id: string) => void
}

function usePhotoTexture({ item, maxAnisotropy, onAspect, onSettled }: PhotoProps) {
  const invalidate = useThree((state) => state.invalidate)
  const [photoTex, setPhotoTex] = useState<Texture | null>(null)
  const source = item.image?.src
  useEffect(() => {
    if (!source) {
      onSettled?.(item.id)
      return
    }
    let active = true
    const loaded = new TextureLoader().load(
      source,
      (texture) => {
        if (!active) return
        configureTexture(texture, maxAnisotropy)
        const image = texture.image as { width?: number; height?: number } | undefined
        if (image?.width && image?.height) onAspect(item.id, image.width / image.height)
        setPhotoTex(texture)
        onSettled?.(item.id)
        invalidate()
      },
      undefined,
      () => {
        if (active) onSettled?.(item.id)
      },
    )
    return () => {
      active = false
      loaded.dispose()
    }
  }, [item.id, source, maxAnisotropy, onAspect, onSettled, invalidate])
  return photoTex
}

/** Redesenha a legenda ao concluir o carregamento da fonte manuscrita. */
function useCaptionTexture(caption: string | undefined, width: number, maxAnisotropy: number) {
  const invalidate = useThree((state) => state.invalidate)
  const [texture, setTexture] = useState<CanvasTexture | null>(null)
  useEffect(() => {
    if (!caption) return
    let active = true
    let current: CanvasTexture | null = null
    const build = () => {
      if (!active) return
      current?.dispose()
      current = renderPolaroidCaptionTexture(caption, width / POLAROID_BORDER_BOTTOM, maxAnisotropy)
      setTexture(current)
      invalidate()
    }
    build()
    document.fonts?.load('500 46px "Caveat"', caption).then(build, () => {
      // A textura inicial já usa a fonte de reserva se a Caveat falhar.
    })
    return () => {
      active = false
      current?.dispose()
    }
  }, [caption, width, maxAnisotropy, invalidate])
  return caption ? texture : null
}

type PolaroidProps = PhotoProps & { shadowTex: Texture; aspect: number }

export function PolaroidCardMesh({
  item,
  shadowTex,
  maxAnisotropy,
  onAspect,
  onSettled,
  aspect,
}: PolaroidProps) {
  const photoTex = usePhotoTexture({ item, maxAnisotropy, onAspect, onSettled })
  const { photoW, photoH, cardW, cardH, photoOffsetY } = polaroidDimensions(aspect)
  const captionTex = useCaptionTexture(item.caption, photoW, maxAnisotropy)

  return (
    <group>
      <mesh position={[0.004, -0.006, -0.0012]}>
        <planeGeometry args={[cardW * 1.1, cardH * 1.1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      <mesh>
        <boxGeometry args={[cardW, cardH, 0.0022]} />
        <meshBasicMaterial color="#efd4d8" transparent toneMapped={false} />
      </mesh>

      <mesh position={[0, photoOffsetY, 0.0013]}>
        <planeGeometry args={[photoW, photoH]} />
        {photoTex ? (
          <meshBasicMaterial
            key={photoTex.uuid}
            map={photoTex}
            color="#faf0f2"
            transparent
            toneMapped={false}
          />
        ) : (
          <meshBasicMaterial key="empty" color="#2a1d22" toneMapped={false} />
        )}
      </mesh>

      {captionTex && (
        <mesh position={[0, -cardH / 2 + POLAROID_BORDER_BOTTOM / 2, 0.0013]}>
          <planeGeometry args={[photoW, POLAROID_BORDER_BOTTOM]} />
          <meshBasicMaterial
            key={captionTex.uuid}
            map={captionTex}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  )
}
