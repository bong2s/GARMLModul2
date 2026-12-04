import * as THREE from 'three'

export interface SceneBounds {
  center: THREE.Vector3
  size: THREE.Vector3
}

export class SceneManager {
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  readonly renderer: THREE.WebGLRenderer
  readonly modelRoot: THREE.Group

  private readonly container: HTMLElement

  private animationRunning = false
  private resetAnimationFrame: number | null = null
  private resizeObserver: ResizeObserver | null = null
  private frameCallback: (() => void) | null = null

  private cameraVideo: HTMLVideoElement | null = null
  private cameraStream: MediaStream | null = null

  private modelScale = 1

  private readonly minModelScale = 0.08
  private readonly maxModelScale = 8

  // ============================================================
  // POINTER STATE
  // ============================================================

  private readonly activePointers =
    new Map<number, THREE.Vector2>()

  private readonly lastSinglePointer =
    new THREE.Vector2()

  private readonly twoFingerLastMidpoint =
    new THREE.Vector2()

  private twoFingerLastDistance = 0

  private twoFingerMode = false

  // ============================================================
  // MOUSE STATE
  // ============================================================

  private mouseRotateActive = false
  private mousePanActive = false

  private readonly lastMousePosition =
    new THREE.Vector2()

  // ============================================================
  // ROTATION
  // ============================================================

  // Virtual trackball (arcball) state
  private readonly ballCenter = new THREE.Vector2()
  private ballRadius = 1
  private readonly ballPrev = new THREE.Vector3()
  private readonly ballCurr = new THREE.Vector3()
  private readonly ballDelta = new THREE.Quaternion()
  private readonly cameraQuat = new THREE.Quaternion()
  private readonly cameraQuatInv = new THREE.Quaternion()
  private readonly projectedCenter = new THREE.Vector3()
  private ballActive = false

  // ============================================================
  // PAN
  // ============================================================

  private readonly panRight =
    new THREE.Vector3()

  private readonly panUp =
    new THREE.Vector3()

  // ============================================================
  // CONSTRUCTOR
  // ============================================================

  constructor(container: HTMLElement) {
    this.container = container

    // ----------------------------------------------------------
    // SCENE
    // ----------------------------------------------------------

    this.scene = new THREE.Scene()

    this.scene.background = null

    // ----------------------------------------------------------
    // MODEL ROOT
    // ----------------------------------------------------------

    this.modelRoot = new THREE.Group()

    this.scene.add(
      this.modelRoot
    )

    // ----------------------------------------------------------
    // CAMERA
    // ----------------------------------------------------------

    const width =
      Math.max(
        container.clientWidth,
        1
      )

    const height =
      Math.max(
        container.clientHeight,
        1
      )

    this.camera =
      new THREE.PerspectiveCamera(
        42,
        width / height,
        0.01,
        100
      )

    this.camera.position.set(
      0,
      0,
      8
    )

    this.camera.lookAt(
      0,
      0,
      0
    )

    // ----------------------------------------------------------
    // RENDERER
    // ----------------------------------------------------------

    this.renderer =
      new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference:
          'high-performance',
      })

    this.renderer.setSize(
      width,
      height
    )

    this.renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        2
      )
    )

    this.renderer.outputColorSpace =
      THREE.SRGBColorSpace

    this.renderer.toneMapping =
      THREE.ACESFilmicToneMapping

    this.renderer.toneMappingExposure =
      1.15

    const canvas =
      this.renderer.domElement

    canvas.style.position =
      'relative'

    canvas.style.display =
      'block'

    canvas.style.width =
      '100%'

    canvas.style.height =
      '100%'

    canvas.style.background =
      'transparent'

    canvas.style.touchAction =
      'none'

    canvas.style.userSelect =
      'none'

    canvas.style.webkitUserSelect =
      'none'

    canvas.style.zIndex =
      '1'

    container.appendChild(
      canvas
    )

    // ----------------------------------------------------------
    // LIGHTS
    // ----------------------------------------------------------

    this.setupLights()

    // ----------------------------------------------------------
    // CONTROLS
    // ----------------------------------------------------------

    this.setupPointerControls()

    // ----------------------------------------------------------
    // RESIZE
    // ----------------------------------------------------------

    this.resizeObserver =
      new ResizeObserver(
        () => {
          this.handleResize()
        }
      )

    this.resizeObserver.observe(
      container
    )
  }

  // ============================================================
  // LIGHTING
  // ============================================================

  private setupLights(): void {
    const hemisphere =
      new THREE.HemisphereLight(
        '#fff1dc',
        '#2b211d',
        1.5
      )

    this.scene.add(
      hemisphere
    )

    const keyLight =
      new THREE.DirectionalLight(
        '#fff8ef',
        2.2
      )

    keyLight.position.set(
      6,
      10,
      8
    )

    this.scene.add(
      keyLight
    )

    const fillLight =
      new THREE.DirectionalLight(
        '#9fc4e4',
        0.8
      )

    fillLight.position.set(
      -7,
      5,
      2
    )

    this.scene.add(
      fillLight
    )
  }

  // ============================================================
  // POINTER CONTROLS
  //
  // TOUCH:
  //   1 finger = rotate
  //   2 fingers = pan + pinch
  //
  // MOUSE:
  //   left  = rotate
  //   right = pan
  //   wheel = zoom
  // ============================================================

  private setupPointerControls(): void {
    const canvas =
      this.renderer.domElement

    // ----------------------------------------------------------
    // POINTER DOWN
    // ----------------------------------------------------------

    canvas.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault()

        try {
          canvas.setPointerCapture(
            event.pointerId
          )
        } catch {
          // Ignore.
        }

        this.activePointers.set(
          event.pointerId,
          new THREE.Vector2(
            event.clientX,
            event.clientY
          )
        )

        // ------------------------------------------------------
        // MOUSE
        // ------------------------------------------------------

        if (
          event.pointerType === 'mouse'
        ) {
          if (
            event.button === 0
          ) {
            this.mouseRotateActive =
              true

            this.mousePanActive =
              false

            this.beginRotate(
              event.clientX,
              event.clientY
            )
          }

          if (
            event.button === 2
          ) {
            this.mouseRotateActive =
              false

            this.mousePanActive =
              true
          }

          this.lastMousePosition.set(
            event.clientX,
            event.clientY
          )

          return
        }

        // ------------------------------------------------------
        // TOUCH / PEN
        // ------------------------------------------------------

        if (
          this.activePointers.size === 1
        ) {
          this.twoFingerMode =
            false

          this.lastSinglePointer.set(
            event.clientX,
            event.clientY
          )

          this.beginRotate(
            event.clientX,
            event.clientY
          )

          return
        }

        if (
          this.activePointers.size === 2
        ) {
          this.ballActive = false

          this.beginTwoFingerGesture()
        }
      },
      {
        passive: false,
      }
    )

    // ----------------------------------------------------------
    // POINTER MOVE
    // ----------------------------------------------------------

    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (
          !this.activePointers.has(
            event.pointerId
          )
        ) {
          return
        }

        event.preventDefault()

        this.activePointers.set(
          event.pointerId,
          new THREE.Vector2(
            event.clientX,
            event.clientY
          )
        )

        // ------------------------------------------------------
        // MOUSE
        // ------------------------------------------------------

        if (
          event.pointerType === 'mouse'
        ) {
          const dx =
            event.clientX -
            this.lastMousePosition.x

          const dy =
            event.clientY -
            this.lastMousePosition.y

          if (
            this.mouseRotateActive
          ) {
            this.rotateArcball(
              event.clientX,
              event.clientY
            )
          }

          if (
            this.mousePanActive
          ) {
            this.panModel(
              dx,
              dy
            )
          }

          this.lastMousePosition.set(
            event.clientX,
            event.clientY
          )

          return
        }

        // ------------------------------------------------------
        // ONE FINGER
        // ------------------------------------------------------

        if (
          this.activePointers.size === 1 &&
          !this.twoFingerMode
        ) {
          this.handleSingleFingerRotate(
            event
          )

          return
        }

        // ------------------------------------------------------
        // TWO FINGERS
        // ------------------------------------------------------

        if (
          this.activePointers.size === 2
        ) {
          this.handleTwoFingerGesture()
        }
      },
      {
        passive: false,
      }
    )

    // ----------------------------------------------------------
    // POINTER END
    // ----------------------------------------------------------

    const endPointer =
      (event: PointerEvent) => {
        this.activePointers.delete(
          event.pointerId
        )

        if (
          event.pointerType === 'mouse'
        ) {
          this.mouseRotateActive =
            false

          this.mousePanActive =
            false

          this.ballActive = false
        }

        try {
          canvas.releasePointerCapture(
            event.pointerId
          )
        } catch {
          // Ignore.
        }

        // ------------------------------------------------------
        // NO POINTER
        // ------------------------------------------------------

        if (
          this.activePointers.size === 0
        ) {
          this.twoFingerMode =
            false

          this.twoFingerLastDistance =
            0

          return
        }

        // ------------------------------------------------------
        // ONE POINTER REMAINS
        // ------------------------------------------------------

        if (
          this.activePointers.size === 1
        ) {
          const remaining =
            [...this.activePointers.values()][0]

          this.lastSinglePointer.copy(
            remaining
          )

          this.beginRotate(
            remaining.x,
            remaining.y
          )

          this.twoFingerMode =
            false

          this.twoFingerLastDistance =
            0
        }
      }

    canvas.addEventListener(
      'pointerup',
      endPointer
    )

    canvas.addEventListener(
      'pointercancel',
      endPointer
    )

    // ----------------------------------------------------------
    // CONTEXT MENU
    // ----------------------------------------------------------

    canvas.addEventListener(
      'contextmenu',
      (event) => {
        event.preventDefault()
      }
    )

    // ----------------------------------------------------------
    // WHEEL
    // ----------------------------------------------------------

    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault()

        const factor =
          Math.exp(
            -event.deltaY * 0.0015
          )

        this.scaleModel(
          factor
        )
      },
      {
        passive: false,
      }
    )
  }

  // ============================================================
  // ONE FINGER ROTATE
  // ============================================================

  private handleSingleFingerRotate(
    event: PointerEvent
  ): void {
    this.rotateArcball(
      event.clientX,
      event.clientY
    )

    this.lastSinglePointer.set(
      event.clientX,
      event.clientY
    )
  }

  // ============================================================
  // BEGIN TWO FINGER
  // ============================================================

  private beginTwoFingerGesture(): void {
    const points =
      [...this.activePointers.values()]

    if (
      points.length !== 2
    ) {
      return
    }

    const a =
      points[0]

    const b =
      points[1]

    const midpoint =
      new THREE.Vector2(
        (a.x + b.x) * 0.5,
        (a.y + b.y) * 0.5
      )

    this.twoFingerLastMidpoint.copy(
      midpoint
    )

    this.twoFingerLastDistance =
      Math.max(
        a.distanceTo(b),
        0.001
      )

    this.twoFingerMode =
      true
  }

  // ============================================================
  // TWO FINGER PAN + PINCH
  // ============================================================

  private handleTwoFingerGesture(): void {
    const points =
      [...this.activePointers.values()]

    if (
      points.length !== 2
    ) {
      return
    }

    const a =
      points[0]

    const b =
      points[1]

    // ----------------------------------------------------------
    // CURRENT MIDPOINT
    // ----------------------------------------------------------

    const midpoint =
      new THREE.Vector2(
        (a.x + b.x) * 0.5,
        (a.y + b.y) * 0.5
      )

    // ----------------------------------------------------------
    // SCREEN DELTA
    // ----------------------------------------------------------

    const dx =
      midpoint.x -
      this.twoFingerLastMidpoint.x

    const dy =
      midpoint.y -
      this.twoFingerLastMidpoint.y

    // ----------------------------------------------------------
    // PAN
    // ----------------------------------------------------------

    if (
      dx !== 0 ||
      dy !== 0
    ) {
      this.panModel(
        dx,
        dy
      )
    }

    // ----------------------------------------------------------
    // PINCH
    // ----------------------------------------------------------

    const distance =
      Math.max(
        a.distanceTo(b),
        0.001
      )

    if (
      this.twoFingerLastDistance > 0
    ) {
      const factor =
        distance /
        this.twoFingerLastDistance

      this.scaleModel(
        factor
      )
    }

    // ----------------------------------------------------------
    // SAVE CURRENT STATE
    // ----------------------------------------------------------

    this.twoFingerLastMidpoint.copy(
      midpoint
    )

    this.twoFingerLastDistance =
      distance
  }

  // ============================================================
  // ARCBALL / VIRTUAL TRACKBALL
  //
  // Titik pointer dipetakan ke bola virtual yang berpusat di
  // posisi layar objek. Rotasi dari titik lama ke titik baru
  // dihitung di ruang kamera, dikonversi ke world, lalu
  // di-premultiply ke modelRoot. Hasil: permukaan objek yang
  // disentuh mengikuti jari (direct manipulation).
  // ============================================================

  private mapToBall(
    clientX: number,
    clientY: number,
    out: THREE.Vector3
  ): void {
    const rect =
      this.renderer.domElement.getBoundingClientRect()

    const x =
      (clientX - rect.left - this.ballCenter.x) /
      this.ballRadius

    // Layar: Y turun positif -> kamera: Y atas positif
    const y =
      -(clientY - rect.top - this.ballCenter.y) /
      this.ballRadius

    const d2 = x * x + y * y

    // Bola di tengah, lembaran hiperbola di tepi (Bell).
    const z =
      d2 <= 0.5
        ? Math.sqrt(1 - d2)
        : 0.5 / Math.sqrt(d2)

    out.set(x, y, z).normalize()
  }

  private beginRotate(
    clientX: number,
    clientY: number
  ): void {
    const rect =
      this.renderer.domElement.getBoundingClientRect()

    if (rect.width <= 0 || rect.height <= 0) {
      this.ballActive = false
      return
    }

    this.modelRoot.updateMatrixWorld(true)

    this.projectedCenter
      .copy(this.modelRoot.position)
      .project(this.camera)

    this.ballCenter.set(
      (this.projectedCenter.x * 0.5 + 0.5) * rect.width,
      (-this.projectedCenter.y * 0.5 + 0.5) * rect.height
    )

    this.ballRadius =
      Math.max(
        Math.min(rect.width, rect.height) * 0.5,
        1
      )

    this.mapToBall(clientX, clientY, this.ballPrev)

    this.ballActive = true
  }

  private rotateArcball(
    clientX: number,
    clientY: number
  ): void {
    if (!this.ballActive) {
      this.beginRotate(clientX, clientY)
      return
    }

    this.mapToBall(clientX, clientY, this.ballCurr)

    if (this.ballPrev.distanceToSquared(this.ballCurr) < 1e-12) {
      return
    }

    // Rotasi di ruang kamera: prev -> curr
    this.ballDelta.setFromUnitVectors(
      this.ballPrev,
      this.ballCurr
    )

    // Ruang kamera -> world: q = Qc * delta * Qc^-1
    this.camera.updateMatrixWorld(true)
    this.camera.getWorldQuaternion(this.cameraQuat)
    this.cameraQuatInv.copy(this.cameraQuat).invert()

    this.ballDelta
      .premultiply(this.cameraQuat)
      .multiply(this.cameraQuatInv)

    this.modelRoot.quaternion
      .premultiply(this.ballDelta)
      .normalize()

    this.ballPrev.copy(this.ballCurr)
  }

  // ============================================================
  // PAN MODEL
  //
  // MODEL MENGIKUT GERAKAN JARI.
  //
  // Jari:
  //   kanan  -> model kanan
  //   kiri   -> model kiri
  //   atas   -> model atas
  //   bawah  -> model bawah
  //
  // Pan TIDAK menggunakan rotasi model.
  // Jadi meskipun motherboard sedang diputar ke belakang,
  // geserannya tetap mengikuti layar/jari.
  // ============================================================

  private panModel(
    dx: number,
    dy: number
  ): void {
    const canvas =
      this.renderer.domElement

    const rect =
      canvas.getBoundingClientRect()

    const height =
      Math.max(
        rect.height,
        1
      )

    const width =
      Math.max(
        rect.width,
        1
      )

    // ----------------------------------------------------------
    // DISTANCE MODEL -> CAMERA
    // ----------------------------------------------------------

    const distance =
      Math.max(
        this.camera.position.distanceTo(
          this.modelRoot.position
        ),
        0.01
      )

    // ----------------------------------------------------------
    // VERTICAL FOV
    // ----------------------------------------------------------

    const verticalFov =
      THREE.MathUtils.degToRad(
        this.camera.fov
      )

    const visibleWorldHeight =
      2 *
      distance *
      Math.tan(
        verticalFov * 0.5
      )

    // ----------------------------------------------------------
    // HORIZONTAL FOV
    // ----------------------------------------------------------

    const visibleWorldWidth =
      visibleWorldHeight *
      (
        width /
        height
      )

    // ----------------------------------------------------------
    // PIXEL -> WORLD
    // ----------------------------------------------------------

    const worldPerPixelX =
      visibleWorldWidth /
      width

    const worldPerPixelY =
      visibleWorldHeight /
      height

    // ----------------------------------------------------------
    // SCREEN RIGHT
    //
    // Camera right vector.
    // ----------------------------------------------------------

    this.panRight.set(
      1,
      0,
      0
    )

    this.panRight.applyQuaternion(
      this.camera.quaternion
    )

    this.panRight.normalize()

    // ----------------------------------------------------------
    // SCREEN UP
    //
    // Camera up vector.
    // ----------------------------------------------------------

    this.panUp.set(
      0,
      1,
      0
    )

    this.panUp.applyQuaternion(
      this.camera.quaternion
    )

    this.panUp.normalize()

    // ----------------------------------------------------------
    // HORIZONTAL
    //
    // dx positif:
    // jari ke kanan
    // model ke kanan
    // ----------------------------------------------------------

    this.modelRoot.position.addScaledVector(
      this.panRight,
      dx * worldPerPixelX
    )

    // ----------------------------------------------------------
    // VERTICAL
    //
    // Browser:
    //   dy positif = jari turun
    //
    // Three.js:
    //   +Y = atas
    //
    // Karena itu dibalik.
    //
    // dy negatif = jari naik
    //              model naik
    // ----------------------------------------------------------

    this.modelRoot.position.addScaledVector(
      this.panUp,
      -dy * worldPerPixelY
    )
  }

  // ============================================================
  // SCALE MODEL
  // ============================================================

  private scaleModel(
    factor: number
  ): void {
    if (
      !Number.isFinite(factor) ||
      factor <= 0
    ) {
      return
    }

    this.modelScale *=
      factor

    this.modelScale =
      THREE.MathUtils.clamp(
        this.modelScale,
        this.minModelScale,
        this.maxModelScale
      )

    this.modelRoot.scale.setScalar(
      this.modelScale
    )
  }

  // ============================================================
  // CAMERA BACKGROUND
  // ============================================================

  async enableAR(): Promise<boolean> {
    return this.startCameraBackground()
  }

  private async startCameraBackground(): Promise<boolean> {
    if (
      !navigator.mediaDevices?.getUserMedia
    ) {
      return false
    }

    if (
      this.cameraStream &&
      this.cameraVideo
    ) {
      return true
    }

    try {
      this.cameraStream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: {
              ideal: 'environment',
            },

            width: {
              ideal: 1920,
              min: 1280,
            },

            height: {
              ideal: 1080,
              min: 720,
            },
          },

          audio: false,
        })
    } catch (error) {
      console.warn(
        'MODUL2: unable to access rear camera.',
        error
      )

      this.cameraStream =
        null

      return false
    }

    const video =
      document.createElement(
        'video'
      )

    video.className =
      'ar-camera-bg'

    video.autoplay =
      true

    video.playsInline =
      true

    video.muted =
      true

    video.setAttribute(
      'playsinline',
      ''
    )

    video.setAttribute(
      'webkit-playsinline',
      ''
    )

    video.srcObject =
      this.cameraStream

    const position =
      window.getComputedStyle(
        this.container
      ).position

    if (
      position === 'static'
    ) {
      this.container.style.position =
        'relative'
    }

    video.style.position =
      'absolute'

    video.style.inset =
      '0'

    video.style.width =
      '100%'

    video.style.height =
      '100%'

    video.style.objectFit =
      'cover'

    video.style.display =
      'block'

    video.style.zIndex =
      '0'

    video.style.pointerEvents =
      'none'

    this.container.prepend(
      video
    )

    this.cameraVideo =
      video

    this.renderer.domElement.style.position =
      'relative'

    this.renderer.domElement.style.zIndex =
      '1'

    this.renderer.domElement.style.background =
      'transparent'

    try {
      await video.play()
    } catch (error) {
      console.warn(
        'MODUL2: camera playback delayed.',
        error
      )
    }

    this.updateCameraVideoLayout()

    return true
  }

  // ============================================================
  // CAMERA VIDEO LAYOUT
  // ============================================================

  private updateCameraVideoLayout(): void {
    if (
      !this.cameraVideo
    ) {
      return
    }

    this.cameraVideo.style.position =
      'absolute'

    this.cameraVideo.style.inset =
      '0'

    this.cameraVideo.style.width =
      '100%'

    this.cameraVideo.style.height =
      '100%'

    this.cameraVideo.style.objectFit =
      'cover'

    this.cameraVideo.style.zIndex =
      '0'

    this.cameraVideo.style.pointerEvents =
      'none'

    this.renderer.domElement.style.position =
      'relative'

    this.renderer.domElement.style.zIndex =
      '1'

    this.renderer.domElement.style.background =
      'transparent'
  }

  // ============================================================
  // FRAME CALLBACK
  // ============================================================

  setFrameCallback(
    callback: () => void
  ): void {
    this.frameCallback =
      callback
  }

  // ============================================================
  // START
  // ============================================================

  start(): void {
    if (
      this.animationRunning
    ) {
      return
    }

    this.animationRunning =
      true

    this.renderer.setAnimationLoop(
      () => {
        this.frameCallback?.()

        this.renderer.render(
          this.scene,
          this.camera
        )
      }
    )
  }

  // ============================================================
  // RESET VIEW
  // ============================================================

  resetView(
    bounds: SceneBounds
  ): void {
    this.cancelResetAnimation()

    this.modelRoot.position.set(
      0,
      0,
      0
    )

    this.modelRoot.quaternion.identity()

    this.modelScale =
      1

    this.modelRoot.scale.setScalar(
      1
    )

    const maxDim =
      Math.max(
        bounds.size.x,
        bounds.size.y,
        bounds.size.z,
        1
      )

    const verticalHalfFov =
      THREE.MathUtils.degToRad(
        this.camera.fov * 0.5
      )

    const horizontalHalfFov =
      Math.atan(
        Math.tan(
          verticalHalfFov
        ) *
        this.camera.aspect
      )

    const distance =
      Math.min(
        30,

        Math.max(
          maxDim * 0.9,

          (
            maxDim * 0.5
          ) /
          Math.tan(
            horizontalHalfFov
          ) *
          1.08
        )
      )

    const startPosition =
      this.camera.position.clone()

    const endPosition =
      bounds.center.clone()

    endPosition.z += distance

    const startedAt =
      performance.now()

    const tween = () => {
      const progress =
        Math.min(
          (
            performance.now() -
            startedAt
          ) / 500,
          1
        )

      const eased =
        1 -
        Math.pow(
          1 - progress,
          3
        )

      this.camera.position.lerpVectors(
        startPosition,
        endPosition,
        eased
      )

      this.camera.lookAt(
        bounds.center
      )

      if (
        progress < 1
      ) {
        this.resetAnimationFrame =
          requestAnimationFrame(
            tween
          )
      } else {
        this.resetAnimationFrame =
          null
      }
    }

    tween()
  }

  // ============================================================
  // CANCEL RESET
  // ============================================================

  private cancelResetAnimation(): void {
    if (
      this.resetAnimationFrame === null
    ) {
      return
    }

    cancelAnimationFrame(
      this.resetAnimationFrame
    )

    this.resetAnimationFrame =
      null
  }

  // ============================================================
  // RESIZE
  // ============================================================

  private handleResize(): void {
    const width =
      this.container.clientWidth

    const height =
      this.container.clientHeight

    if (
      width <= 0 ||
      height <= 0
    ) {
      return
    }

    this.camera.aspect =
      width / height

    this.camera.updateProjectionMatrix()

    this.renderer.setSize(
      width,
      height
    )

    this.renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        2
      )
    )

    this.updateCameraVideoLayout()
  }

  // ============================================================
  // DISPOSE
  // ============================================================

  dispose(): void {
    this.cancelResetAnimation()

    this.renderer.setAnimationLoop(
      null
    )

    this.animationRunning =
      false

    this.resizeObserver?.disconnect()

    this.cameraStream
      ?.getTracks()
      .forEach(
        (track) => {
          track.stop()
        }
      )

    this.cameraStream =
      null

    if (
      this.cameraVideo
    ) {
      this.cameraVideo.pause()

      this.cameraVideo.srcObject =
        null

      this.cameraVideo.remove()

      this.cameraVideo =
        null
    }

    this.activePointers.clear()

    this.renderer.dispose()

    this.renderer.domElement.remove()
  }
}