import { useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import type { OrthographicCamera, WebGLInfo } from 'three'

const OPTIONS = new URLSearchParams(location.search)
export const LOW_QUALITY = OPTIONS.get('quality') === 'low'
export const DPR = Math.min(devicePixelRatio, LOW_QUALITY ? 1 : 1.5)
export const RESOLUTION = LOW_QUALITY ? 512 : 1024

export const probe = {
  frames: 0,
  ready: false,
  galleryReady: false,
  at: '',
  moving: false,
  pose: [] as number[],
  ms: [] as number[],
  calls: 0,
  triangles: 0,
  textures: 0,
  geometries: 0,
  geoBytes: 0,
  formats: [] as number[],
  materials: [] as string[],
  dpr: DPR,
  res: RESOLUTION,
  loadMs: 0,
  progress: 0,
}
Object.assign(window, { probe })

function sampleRenderer(info: WebGLInfo) {
  probe.calls = info.render.calls
  probe.triangles = info.render.triangles
  probe.textures = info.memory.textures
  probe.geometries = info.memory.geometries
}

/** Lê as contagens após o desenho, sem solicitar quadros extras em repouso. */
export function useRenderMetrics() {
  const { scene, gl } = useThree()
  useLayoutEffect(() => {
    const original = scene.onAfterRender
    scene.onAfterRender = () => sampleRenderer(gl.info)
    return () => {
      scene.onAfterRender = original
    }
  }, [scene, gl])
}

export function recordFrame(camera: OrthographicCamera, progress: number, info: WebGLInfo) {
  probe.pose = [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.zoom]
  probe.progress = progress
  probe.frames++
  sampleRenderer(info)
}
