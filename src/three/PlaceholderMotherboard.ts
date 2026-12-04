import * as THREE from 'three'

export type ComponentCategory = 'cpu' | 'ram' | 'bus' | 'pcb' | 'io'

export interface PlaceholderComponent {
  object: THREE.Object3D
  category: ComponentCategory
  label: string
  description: string
}

/**
 * Builds a clean, stylized 3D motherboard from Three.js primitives so the
 * application renders something meaningful before a real GLB is available.
 * Each sub-component is tagged with userData for category filtering.
 */
export class PlaceholderMotherboard {
  private group: THREE.Group
  private components: PlaceholderComponent[] = []

  constructor() {
    this.group = new THREE.Group()
    this.group.name = 'PlaceholderMotherboard'
    this.build()
  }

  get object(): THREE.Group {
    return this.group
  }

  get allComponents(): PlaceholderComponent[] {
    return this.components
  }

  private build(): void {
    this.buildPCB()
    this.buildCPU()
    this.buildRAM()
    this.buildBuses()
    this.buildIOPorts()
    this.buildStandoffs()
  }

  private buildPCB(): void {
    const boardGeo = new THREE.BoxGeometry(8, 0.18, 6)
    const boardMat = new THREE.MeshStandardMaterial({
      color: '#0d3b22',
      roughness: 0.85,
      metalness: 0.3,
    })
    const board = new THREE.Mesh(boardGeo, boardMat)
    board.position.y = 0
    board.castShadow = true
    board.receiveShadow = true
    board.userData = { category: 'pcb', label: 'PCB' }

    // subtle PCB traces using thin emissive lines
    const traceMat = new THREE.MeshStandardMaterial({
      color: '#2a7a4a',
      emissive: '#1a5a35',
      emissiveIntensity: 0.4,
      roughness: 0.5,
    })
    const tracePositions: [number, number, number, number][] = [
      [0, 0.1, 0, 5], [1.5, 0.1, 1, 3.2], [-2, 0.1, -0.8, 2.5], [2.2, 0.1, -1.5, 2],
    ]
    for (const [x, y, z, len] of tracePositions) {
      const trace = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.04), traceMat)
      trace.position.set(x, y, z)
      board.add(trace)
    }

    this.group.add(board)
    this.components.push({
      object: board,
      category: 'pcb',
      label: 'Printed Circuit Board',
      description: 'The fiberglass substrate that electrically connects all components. This placeholder shows a stylized green PCB with copper traces.',
    })
  }

  private buildCPU(): void {
    const socketGroup = new THREE.Group()

    // CPU socket base
    const socketBaseGeo = new THREE.BoxGeometry(2.2, 0.12, 2.2)
    const socketMat = new THREE.MeshStandardMaterial({ color: '#1a1a2a', roughness: 0.7, metalness: 0.4 })
    const socketBase = new THREE.Mesh(socketBaseGeo, socketMat)
    socketBase.position.y = 0.15
    socketBase.castShadow = true
    socketBase.receiveShadow = true
    socketGroup.add(socketBase)

    // CPU die
    const dieGeo = new THREE.BoxGeometry(1.8, 0.35, 1.8)
    const dieMat = new THREE.MeshStandardMaterial({
      color: '#c8c8d0',
      roughness: 0.25,
      metalness: 0.85,
      emissive: '#1a2a4a',
      emissiveIntensity: 0.15,
    })
    const die = new THREE.Mesh(dieGeo, dieMat)
    die.position.y = 0.38
    die.castShadow = true
    die.receiveShadow = true
    socketGroup.add(die)

    // IHS (integrated heat spreader) bevel
    const ihsGeo = new THREE.BoxGeometry(1.6, 0.08, 1.6)
    const ihsMat = new THREE.MeshStandardMaterial({ color: '#d4d4dc', roughness: 0.15, metalness: 0.9 })
    const ihs = new THREE.Mesh(ihsGeo, ihsMat)
    ihs.position.y = 0.6
    ihs.castShadow = true
    socketGroup.add(ihs)

    // CPU label engraving (small box)
    const labelGeo = new THREE.PlaneGeometry(0.8, 0.12)
    const labelMat = new THREE.MeshStandardMaterial({ color: '#333340', roughness: 0.6 })
    const label = new THREE.Mesh(labelGeo, labelMat)
    label.rotation.x = -Math.PI / 2
    label.position.y = 0.645
    socketGroup.add(label)

    socketGroup.position.set(-1.5, 0, 0)
    socketGroup.userData = { category: 'cpu', label: 'CPU' }

    this.group.add(socketGroup)
    this.components.push({
      object: socketGroup,
      category: 'cpu',
      label: 'CPU (Processor)',
      description: 'The central processing unit executes instructions and performs computations. This placeholder shows a stylized CPU with a metal heat spreader on a socket base.',
    })
  }

  private buildRAM(): void {
    const ramGroup = new THREE.Group()

    // RAM slots (DIMM)
    const slotColors = ['#2a2a35', '#2a2a35', '#1a1a2a', '#2a2a35']
    const slotPositions: [number, number][] = [
      [0, 0], [0.42, 0], [0.84, 0], [1.26, 0],
    ]

    slotPositions.forEach(([x], idx) => {
      // slot connector
      const slotGeo = new THREE.BoxGeometry(0.22, 0.1, 2.8)
      const slotMat = new THREE.MeshStandardMaterial({
        color: slotColors[idx],
        roughness: 0.6,
        metalness: 0.3,
      })
      const slot = new THREE.Mesh(slotGeo, slotMat)
      slot.position.set(x, 0.14, 0)
      slot.castShadow = true
      slot.receiveShadow = true
      ramGroup.add(slot)
    })

    // Two populated RAM sticks
    for (const stickX of [0, 0.84]) {
      const stickGroup = new THREE.Group()

      // PCB of the stick
      const stickPcbGeo = new THREE.BoxGeometry(0.18, 1.8, 2.6)
      const stickPcbMat = new THREE.MeshStandardMaterial({ color: '#0d2a18', roughness: 0.8, metalness: 0.2 })
      const stickPcb = new THREE.Mesh(stickPcbGeo, stickPcbMat)
      stickPcb.position.y = 1.05
      stickPcb.castShadow = true
      stickPcb.receiveShadow = true
      stickGroup.add(stickPcb)

      // RAM chips
      const chipMat = new THREE.MeshStandardMaterial({ color: '#1a1a25', roughness: 0.4, metalness: 0.6 })
      for (let i = 0; i < 8; i++) {
        const chipGeo = new THREE.BoxGeometry(0.14, 0.22, 0.28)
        const chip = new THREE.Mesh(chipGeo, chipMat)
        chip.position.set(0, 0.55 + i * 0.22, 0)
        chip.castShadow = true
        stickGroup.add(chip)
      }

      // Heat spreader
      const spreaderGeo = new THREE.BoxGeometry(0.2, 1.4, 2.5)
      const spreaderMat = new THREE.MeshStandardMaterial({
        color: '#3a5a7a',
        roughness: 0.2,
        metalness: 0.9,
        emissive: '#1a3a5a',
        emissiveIntensity: 0.1,
      })
      const spreader = new THREE.Mesh(spreaderGeo, spreaderMat)
      spreader.position.set(0, 1.4, 0)
      spreader.castShadow = true
      stickGroup.add(spreader)

      stickGroup.position.set(stickX, 0.1, 0)
      ramGroup.add(stickGroup)
    }

    ramGroup.position.set(1.8, 0, 0.4)
    ramGroup.userData = { category: 'ram', label: 'RAM' }

    this.group.add(ramGroup)
    this.components.push({
      object: ramGroup,
      category: 'ram',
      label: 'RAM (Memory)',
      description: 'Random-access memory provides fast temporary storage for active data. This placeholder shows four DIMM slots with two populated sticks featuring heat spreaders.',
    })
  }

  private buildBuses(): void {
    const busGroup = new THREE.Group()

    const busMat = new THREE.MeshStandardMaterial({
      color: '#c8a83a',
      roughness: 0.3,
      metalness: 0.9,
      emissive: '#6a5a1a',
      emissiveIntensity: 0.15,
    })

    // Horizontal buses connecting CPU to RAM area
    const busConfigs: [number, number, number, number, number, number][] = [
      [0, 0.1, -1.2, 4.5, 0.04, 0.06],
      [0, 0.1, -0.8, 4.5, 0.04, 0.06],
      [0, 0.1, -0.4, 4.5, 0.04, 0.06],
      [0, 0.1, 1.4, 4.5, 0.04, 0.06],
      [0, 0.1, 1.8, 4.5, 0.04, 0.06],
    ]

    for (const [x, y, z, w, h, d] of busConfigs) {
      const geo = new THREE.BoxGeometry(w, h, d)
      const bus = new THREE.Mesh(geo, busMat)
      bus.position.set(x, y, z)
      bus.castShadow = true
      bus.receiveShadow = true
      busGroup.add(bus)
    }

    // Chipset
    const chipsetGeo = new THREE.BoxGeometry(1.0, 0.22, 1.0)
    const chipsetMat = new THREE.MeshStandardMaterial({ color: '#1a1a25', roughness: 0.3, metalness: 0.7 })
    const chipset = new THREE.Mesh(chipsetGeo, chipsetMat)
    chipset.position.set(0.3, 0.2, 1.6)
    chipset.castShadow = true
    chipset.receiveShadow = true
    busGroup.add(chipset)

    // Chipset label
    const chipLabelGeo = new THREE.PlaneGeometry(0.5, 0.08)
    const chipLabelMat = new THREE.MeshStandardMaterial({ color: '#444450', roughness: 0.5 })
    const chipLabel = new THREE.Mesh(chipLabelGeo, chipLabelMat)
    chipLabel.rotation.x = -Math.PI / 2
    chipLabel.position.set(0.3, 0.322, 1.6)
    busGroup.add(chipLabel)

    busGroup.userData = { category: 'bus', label: 'Buses' }

    this.group.add(busGroup)
    this.components.push({
      object: busGroup,
      category: 'bus',
      label: 'Buses & Chipset',
      description: 'Buses are the communication channels that transfer data between components. This placeholder shows gold traces and a chipset controller on the PCB.',
    })
  }

  private buildIOPorts(): void {
    const ioGroup = new THREE.Group()

    // I/O shield backplate
    const shieldGeo = new THREE.BoxGeometry(3.5, 1.0, 0.12)
    const shieldMat = new THREE.MeshStandardMaterial({ color: '#4a4a55', roughness: 0.3, metalness: 0.8 })
    const shield = new THREE.Mesh(shieldGeo, shieldMat)
    shield.position.set(0.5, 0.7, -2.95)
    shield.castShadow = true
    ioGroup.add(shield)

    // USB ports
    const usbGeo = new THREE.BoxGeometry(0.5, 0.22, 0.15)
    const usbMat = new THREE.MeshStandardMaterial({ color: '#1a6acf', roughness: 0.3, metalness: 0.5, emissive: '#0a3a7a', emissiveIntensity: 0.2 })
    for (let i = 0; i < 4; i++) {
      const usb = new THREE.Mesh(usbGeo, usbMat)
      usb.position.set(-0.9 + i * 0.6, 0.65, -2.98)
      ioGroup.add(usb)
    }

    // Ethernet port
    const ethGeo = new THREE.BoxGeometry(0.8, 0.3, 0.15)
    const ethMat = new THREE.MeshStandardMaterial({ color: '#1a1a25', roughness: 0.4, metalness: 0.5 })
    const eth = new THREE.Mesh(ethGeo, ethMat)
    eth.position.set(1.8, 0.7, -2.98)
    ioGroup.add(eth)

    // Audio jacks
    for (let i = 0; i < 3; i++) {
      const jackGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.15, 16)
      const jackColors = ['#2acc4a', '#f48c2a', '#cc2a4a']
      const jackMat = new THREE.MeshStandardMaterial({ color: jackColors[i], roughness: 0.3, metalness: 0.7 })
      const jack = new THREE.Mesh(jackGeo, jackMat)
      jack.rotation.x = Math.PI / 2
      jack.position.set(2.5, 0.7 - i * 0.25, -2.98)
      ioGroup.add(jack)
    }

    ioGroup.userData = { category: 'io', label: 'I/O Ports' }

    this.group.add(ioGroup)
    this.components.push({
      object: ioGroup,
      category: 'io',
      label: 'I/O Ports',
      description: 'The rear I/O panel provides external connectivity — USB, Ethernet, and audio ports. This placeholder shows a stylized backplate with colored connectors.',
    })
  }

  private buildStandoffs(): void {
    const standoffMat = new THREE.MeshStandardMaterial({ color: '#888890', roughness: 0.3, metalness: 0.9 })
    const positions: [number, number][] = [
      [-3.8, -2.8], [3.8, -2.8], [-3.8, 2.8], [3.8, 2.8],
    ]
    for (const [x, z] of positions) {
      const geo = new THREE.CylinderGeometry(0.08, 0.08, 0.15, 12)
      const standoff = new THREE.Mesh(geo, standoffMat)
      standoff.position.set(x, -0.16, z)
      standoff.castShadow = true
      this.group.add(standoff)
    }
  }

  /** Compute the bounding box for camera framing. */
  getBounds() {
    const box = new THREE.Box3().setFromObject(this.group)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)
    return { center, size }
  }

  dispose(): void {
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry?.dispose()
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose())
        } else {
          child.material?.dispose()
        }
      }
    })
  }
}
