import { Component, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei/web/Html.js'
import { CanvasTexture, SRGBColorSpace, type Mesh, type Object3D } from 'three'
import { ProjectMenu, projectView, type ProjectNav } from './ProjectMenu'
import { splitCRT } from './crtGlass'
import { glassWidth, glassHeight } from './terminalLayout'
import { useTerminal } from './useTerminal'

type Props = ProjectNav & { scene: Object3D; active: boolean; zoom: number; low: boolean; onExit: () => void }

// Uma falha no monitor deve ficar restrita ao computador.
export class Terminal extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : <TerminalScreen {...this.props} />
  }
}

function TerminalScreen({ scene, projects, selected, select, active, zoom, low, onExit }: Props) {
  const glass = useMemo(() => splitCRT(scene), [scene])
  const screen = useRef<Mesh>(null)
  const [controls, setControls] = useState<HTMLDivElement | null>(null)
  const [cursor, highlight] = useState(0)
  const view = useMemo(
    () => projectView({ projects, selected, select }, cursor, highlight),
    [projects, selected, select, cursor],
  )
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = low ? 768 : 1536
    canvas.height = Math.round((canvas.width * glassHeight) / glassWidth)
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [low])

  useLayoutEffect(() => {
    const restore = glass.mount()
    return () => {
      restore()
      texture.dispose()
    }
  }, [glass, texture])

  useTerminal({ screen, view, texture, active, controls, zoom, onExit })
  return (
    <>
      <mesh ref={screen} geometry={glass.screen}>
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {active && (
        <Html center position={glass.origin} style={{ pointerEvents: 'none' }}>
          <div ref={setControls}>
            <ProjectMenu view={view} accessible />
          </div>
        </Html>
      )}
    </>
  )
}
