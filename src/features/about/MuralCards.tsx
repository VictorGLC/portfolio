import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import type { Vector3, Texture } from 'three'
import { isMuralNoteContent, type MuralNoteContent } from '../../content'
import { itemPlacement, NOTE_W, NOTE_H, RESUME_W, RESUME_H } from './muralGeometry'
import { createDropShadowTexture, renderStickyNoteTexture } from './muralTextures'
import { PolaroidCardMesh } from './PolaroidCardMesh'
import { renderResumePreviewTexture } from './resumePreview'
import type { MuralCard } from './useMuralCards'

function PushPin({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0052, 0.0046, 0.005, 16]} />
        <meshBasicMaterial color="#c89ea4" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.0028]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0026, 0.0038, 0.002, 16]} />
        <meshBasicMaterial color="#eed6da" toneMapped={false} />
      </mesh>
    </group>
  )
}

function ResumeCardMesh({
  markdown,
  shadowTex,
  maxAnisotropy,
}: {
  markdown?: string
  shadowTex: Texture
  maxAnisotropy: number
}) {
  const resumeTex = useMemo(() => {
    if (!markdown) return null
    return renderResumePreviewTexture(markdown, maxAnisotropy)
  }, [markdown, maxAnisotropy])

  useEffect(() => {
    return () => {
      resumeTex?.dispose()
    }
  }, [resumeTex])

  return (
    <group>
      <mesh position={[0.005, -0.007, -0.0012]}>
        <planeGeometry args={[RESUME_W * 1.09, RESUME_H * 1.07]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      <mesh>
        <boxGeometry args={[RESUME_W, RESUME_H, 0.0018]} />
        <meshBasicMaterial color="#efd4d8" transparent toneMapped={false} />
      </mesh>

      {resumeTex && (
        <mesh position={[0, 0, 0.0011]}>
          <planeGeometry args={[RESUME_W, RESUME_H]} />
          <meshBasicMaterial
            key={resumeTex.uuid}
            map={resumeTex}
            color="#f3d8dc"
            transparent
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  )
}

function StickyNoteCardMesh({
  content,
  shadowTex,
  maxAnisotropy,
}: {
  content: MuralNoteContent
  shadowTex: Texture
  maxAnisotropy: number
}) {
  const noteTex = useMemo(() => renderStickyNoteTexture(content, maxAnisotropy), [content, maxAnisotropy])

  useEffect(() => {
    return () => {
      noteTex.dispose()
    }
  }, [noteTex])

  return (
    <group>
      <mesh position={[0.004, -0.007, -0.0012]}>
        <planeGeometry args={[NOTE_W * 1.12, NOTE_H * 1.12]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      <mesh>
        <boxGeometry args={[NOTE_W, NOTE_H, 0.0018]} />
        <meshBasicMaterial color="#dcb37a" transparent toneMapped={false} />
      </mesh>

      <mesh position={[0, 0, 0.0011]}>
        <planeGeometry args={[NOTE_W, NOTE_H]} />
        <meshBasicMaterial key={noteTex.uuid} map={noteTex} color="#f4d8dd" transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

type MuralCardsProps = {
  anchorPos: Vector3
  cards: MuralCard[]
  activeId: string | null
  onAspect: (id: string, aspect: number) => void
  onPhotoSettled?: (id: string) => void
}

/** A sombra é compartilhada pelos papéis e liberada com o mural. */
export function MuralCards({ anchorPos, cards, activeId, onAspect, onPhotoSettled }: MuralCardsProps) {
  const gl = useThree((state) => state.gl)
  const maxAnisotropy = useMemo(() => Math.min(8, gl.capabilities.getMaxAnisotropy()), [gl])
  const shadowTex = useMemo(() => createDropShadowTexture(), [])
  useEffect(() => () => shadowTex.dispose(), [shadowTex])

  return (
    <group position={anchorPos} rotation={[0, Math.PI / 2, 0]}>
      {cards.map(({ item, aspect, markdown }, index) => {
        const { x, y, z, rotation, pinX, pinY } = itemPlacement(item, aspect, index)
        return (
          <group key={item.id}>
            <PushPin position={[pinX, pinY, z + 0.0045]} />
            <group
              visible={item.id !== activeId}
              name={`mural_item_${item.id}`}
              position={[x, y, z]}
              rotation={[0, 0, rotation]}
            >
              {item.type === 'polaroid' && (
                <PolaroidCardMesh
                  item={item}
                  aspect={aspect}
                  shadowTex={shadowTex}
                  maxAnisotropy={maxAnisotropy}
                  onAspect={onAspect}
                  onSettled={onPhotoSettled}
                />
              )}
              {item.type === 'resume' && (
                <ResumeCardMesh markdown={markdown} shadowTex={shadowTex} maxAnisotropy={maxAnisotropy} />
              )}
              {item.type === 'note' && isMuralNoteContent(item.content) && (
                <StickyNoteCardMesh
                  content={item.content}
                  shadowTex={shadowTex}
                  maxAnisotropy={maxAnisotropy}
                />
              )}
            </group>
          </group>
        )
      })}
    </group>
  )
}
