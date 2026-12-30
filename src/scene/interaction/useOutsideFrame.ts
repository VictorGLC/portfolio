import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import type { Size } from '../camera/framing'

/** Testa a borda de um objeto frontal na projeção ortográfica final. */
export function useOutsideFrame(frame: Size | null, onExit: () => void) {
  const canvas = useThree((state) => state.gl.domElement)
  const width = frame?.width
  const height = frame?.height
  useEffect(() => {
    if (!width || !height) return
    const halfWidth = width / 2
    const halfHeight = height / 2
    const stage = canvas.closest('.stage') ?? canvas
    function outside(event: Event) {
      if (!(event instanceof MouseEvent) || (event.target !== canvas && event.target !== stage)) return
      const box = canvas.getBoundingClientRect()
      const dx = Math.abs(event.clientX - box.left - box.width / 2)
      const dy = Math.abs(event.clientY - box.top - box.height / 2)
      if (dx > halfWidth || dy > halfHeight) onExit()
    }
    stage.addEventListener('click', outside)
    return () => stage.removeEventListener('click', outside)
  }, [canvas, width, height, onExit])
}
