import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { LoadingManager, Mesh, MeshBasicMaterial, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { LOW_QUALITY, probe, RESOLUTION } from './probe'

const ROOM_URL = `/media/models/room-${RESOLUTION}.glb?layout=mural-1`
const EXPECTED_MODEL_BYTES = LOW_QUALITY ? 1_269_604 : 2_591_380

/** O worker do Basis precisa de compilação dinâmica. A permissão fica restrita a ele. */
class RoomTextureLoader extends KTX2Loader {
  override async init() {
    await super.init()
    if (this.workerSourceURL.startsWith('blob:')) {
      URL.revokeObjectURL(this.workerSourceURL)
      this.workerSourceURL = '/basis/worker.js'
    }
  }
}

class RoomLoader extends GLTFLoader {
  constructor() {
    super(new LoadingManager())
    this.setMeshoptDecoder(MeshoptDecoder)
  }
}

function prepareMesh(mesh: Mesh) {
  mesh.frustumCulled = true
  mesh.geometry.computeBoundingSphere()
  const material = mesh.material
  if (!(material instanceof MeshBasicMaterial)) {
    throw Error('A cena 3D precisa de material unlit (MeshBasicMaterial).')
  }
  material.toneMapped = false
  if (material.name === 'Vidro_lupa') {
    material.transparent = true
    material.depthWrite = false
  }
  probe.materials.push(material.name)
  if (material.map) probe.formats.push(material.map.format)
  const { attributes, index } = mesh.geometry
  for (const attribute of [...Object.values(attributes), index]) {
    if (attribute) probe.geoBytes += attribute.array.byteLength
  }
}

function prepareScene(scene: Object3D) {
  probe.geoBytes = 0
  probe.materials = []
  probe.formats = []
  scene.traverse((object) => {
    if (object instanceof Mesh) prepareMesh(object)
  })
  probe.loadMs = performance.now()
}

/** O cache do Fiber conserva o GLB. Os workers do KTX2 só vivem durante a decodificação. */
export function useRoomModel(onProgress?: (ratio: number) => void) {
  const renderer = useThree((state) => state.gl)
  const progressRef = useRef(onProgress)
  progressRef.current = onProgress
  const { scene } = useLoader(
    RoomLoader,
    ROOM_URL,
    (loader) => {
      const basis = new RoomTextureLoader().setTranscoderPath('/basis/').detectSupport(renderer)
      loader.setKTX2Loader(basis)
      loader.manager.onLoad = () => {
        if (basis.transcoderPending) basis.dispose()
        loader.setKTX2Loader(null)
        loader.manager.onLoad = () => {}
      }
    },
    (event) => {
      const total = event.lengthComputable && event.total > 0 ? event.total : EXPECTED_MODEL_BYTES
      progressRef.current?.(Math.min(1, event.loaded / total))
    },
  )
  useLayoutEffect(() => prepareScene(scene), [scene])
  useEffect(() => {
    progressRef.current?.(1)
  }, [scene])
  return scene
}
