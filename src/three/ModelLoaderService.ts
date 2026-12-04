import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export interface GLTFLoadResult {
  model: THREE.Group
  onLoad?: (gltf: THREE.Group) => void
}

/**
 * Service for loading a GLTF/GLB model from a given URL.
 * Falls back gracefully if the file is not found.
 */
export class ModelLoaderService {
  private loader: GLTFLoader

  constructor() {
    this.loader = new GLTFLoader()
  }

  /**
   * Attempts to load a GLB/GLTF model from the given path.
   * Returns the model group on success, or null if the file
   * is not found / fails to parse.
   */
  async loadModel(url: string): Promise<THREE.Group | null> {
    return new Promise((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          const model = gltf.scene

          // Enable shadows on all meshes
          model.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = true
              child.receiveShadow = true
            }
          })

          // Normalize model scale and position
          this.normalizeModel(model)

          resolve(model)
        },
        undefined,
        (error) => {
          console.warn(`[ModelLoaderService] Could not load "${url}":`, error)
          resolve(null)
        },
      )
    })
  }

  /** Scale and center the model so it fits nicely in the viewport. */
  private normalizeModel(model: THREE.Group): void {
    const box = new THREE.Box3().setFromObject(model)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const targetSize = 8
    const scale = targetSize / maxDim

    model.scale.setScalar(scale)

    // Recompute after scaling
    const newBox = new THREE.Box3().setFromObject(model)
    const newCenter = new THREE.Vector3()
    newBox.getCenter(newCenter)

    model.position.sub(newCenter)
    model.position.y += newBox.min.y * -1 // rest on ground plane
  }
}
