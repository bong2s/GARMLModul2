// Viewer for GARML Modul 2.
//
// Memuat SATU GLB Modul 2 (motherboard__components.glb), merebahkannya seperti model Modul 8,
// membagi mesh-nya menjadi empat bagian (CPU, MEMORY, I/O, MOTHERBOARD) dengan pivot sendiri
// pada posisi rakitan aslinya, lalu menyediakan seleksi / manipulasi / AR seperti Modul 8.
//
// AR terlacak dunia nyata hanya lewat WebXR di ./session.ts. Pratinjau (3D di atas gambar
// kamera) dan mode cadangan giroskop TIDAK terlacak dan diberi label oleh UI.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { type ComponentCategory } from "../types";
import { ASSEMBLY_ROTATE_X, ASSEMBLY_TARGET_SIZE, DIM_OPACITY, MODEL_LAYOUT } from "./config";
import { PART_ORDER, partitionMeshes } from "./partition";
import { SceneManager, type TransformMode } from "./scene";
import { ARSession, type ARState } from "./session";

export type { TransformMode } from "./scene";
export type { ARState } from "./session";

export const MODEL_URL = `${import.meta.env.BASE_URL}motherboard__components.glb`;

export interface PartInfo {
  id: ComponentCategory;
  label: string;
  color: string;
  /** Pivot group bagian ini (ikut bergerak/berputar/zoom saat manipulasi manual). */
  group: THREE.Group;
  /** Titik jangkar hotspot dalam ruang lokal pivot. */
  anchor: THREE.Vector3;
  /** Setengah ukuran box bagian dalam ruang lokal pivot. */
  half: THREE.Vector3;
  /** false = tidak dihitung sebagai penghalang hotspot bagian lain (papan induk melingkupi semuanya). */
  occludes: boolean;
}

export interface ViewerCallbacks {
  onProgress?: (loaded: number, total: number, label: string) => void;
  /** Masalah non-fatal (mis. GLB gagal dimuat). */
  onError?: (message: string) => void;
  onReady?: () => void;
  /** Sebuah bagian diketuk di tampilan 3D. */
  onModelPick?: (modelId: ComponentCategory) => void;
  /** Drag dimulai pada bagian yang belum dipilih (mode individual) dan memilihnya. */
  onAutoSelect?: (modelId: ComponentCategory) => void;
  /** Sekali per frame, setelah lampu diperbarui (menggerakkan lapisan hotspot). */
  onFrame?: () => void;
  onARState?: (state: ARState) => void;
  onAREnded?: (error?: string) => void;
  onARInfo?: (info: { mode: string; reason?: string; widthM: number; note?: string }) => void;
}

export interface Viewer {
  readonly sm: SceneManager;
  readonly parts: PartInfo[];
  readonly session: ARSession;
  select(modelId: string | null): void;
  getSelected(): string | null;
  setMode(mode: TransformMode): void;
  getMode(): TransformMode;
  zoom(direction: number): boolean;
  resetSelected(): boolean;
  resetAll(): void;
  resetView(): void;
  setViewInsets(top: number, bottom: number, left: number, right: number, animate?: boolean): void;
  isGestureActive(): boolean;
  isARSupported(): Promise<boolean>;
  startPreviewCamera(): Promise<boolean>;
  /** true bila GLB Modul 2 berhasil dimuat (false = kotak penanda sementara). */
  isModelLoaded(): boolean;
  dispose(): void;
}

interface MaterialState {
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
}

export function createViewer(host: HTMLElement, overlayRoot: HTMLElement, cb: ViewerCallbacks = {}): Viewer {
  const sm = new SceneManager(host);

  const parts: PartInfo[] = [];
  const modelMeshes: THREE.Mesh[] = [];
  const meshModel = new Map<THREE.Mesh, ComponentCategory>();
  const materialStates = new Map<THREE.Material, MaterialState>();
  const arrangement = new THREE.Group();
  sm.modelRoot.add(arrangement);

  let arBaseScale = 0.07;
  let selectedId: string | null = null;
  let disposed = false;
  let modelLoaded = false;

  // ------------------------------------------------------------------
  // loading
  // ------------------------------------------------------------------

  const loader = new GLTFLoader();

  /** Kotak penanda sementara bila GLB gagal dimuat (tidak menggantikan model asli). */
  function placeholderAssembly(): THREE.Group {
    const g = new THREE.Group();
    const spots: Record<ComponentCategory, [number, number, number, number, number]> = {
      motherboard: [0, 0, 0, 4.4, 4.4],
      cpu: [0, 0.2, 0, 1.1, 1.1],
      memory: [1.6, 0.2, 0, 0.5, 2.2],
      io: [-1.7, 0.2, -1.2, 0.9, 1.4],
    };
    for (const id of PART_ORDER) {
      const [x, y, z, w, d] = spots[id];
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, id === "motherboard" ? 0.15 : 0.35, d),
        new THREE.MeshStandardMaterial({ color: MODEL_LAYOUT[id].color, roughness: 0.6, metalness: 0.2 })
      );
      mesh.name = id === "cpu" ? "CPU" : id === "memory" ? "RAM" : id === "io" ? "USB_placeholder" : "MotherBoard";
      mesh.position.set(x, y, z);
      g.add(mesh);
    }
    return g;
  }

  async function loadModel(): Promise<THREE.Object3D | null> {
    cb.onProgress?.(0, 1, "Motherboard");
    try {
      const gltf = await loader.loadAsync(MODEL_URL);
      cb.onProgress?.(1, 1, "Motherboard");
      return gltf.scene;
    } catch (error) {
      console.warn(`MODUL2: gagal memuat ${MODEL_URL}`, error);
      cb.onError?.("Model motherboard gagal dimuat");
      return null;
    }
  }

  // ------------------------------------------------------------------
  // scene assembly
  // ------------------------------------------------------------------

  function assemble(loaded: THREE.Object3D | null): void {
    modelLoaded = loaded !== null;
    const source = loaded ?? placeholderAssembly();

    // 1) rebahkan + normalisasi dari bounding box asli GLB, 2) letakkan di lantai (y = 0), pusat di x/z = 0
    const assembly = new THREE.Group();
    assembly.add(source);
    assembly.rotation.x = loaded ? ASSEMBLY_ROTATE_X : 0;
    arrangement.add(assembly);
    assembly.updateMatrixWorld(true);
    const rawSize = new THREE.Box3().setFromObject(assembly, true).getSize(new THREE.Vector3());
    assembly.scale.multiplyScalar(ASSEMBLY_TARGET_SIZE / Math.max(rawSize.x, rawSize.y, rawSize.z, 1e-6));
    assembly.updateMatrixWorld(true);
    const norm = new THREE.Box3().setFromObject(assembly, true);
    const normCentre = norm.getCenter(new THREE.Vector3());
    assembly.position.set(-normCentre.x, -norm.min.y, -normCentre.z);
    assembly.updateMatrixWorld(true);

    // 3) bagi mesh menjadi bagian; pivot = pusat box bagian, pose rakitan asli dipertahankan
    const split = partitionMeshes(assembly);
    const pivots = new Map<ComponentCategory, THREE.Group>();
    const boxes = new Map<ComponentCategory, THREE.Box3>();
    for (const id of PART_ORDER) {
      const box = new THREE.Box3();
      for (const mesh of split[id]) box.expandByObject(mesh, true);
      const group = new THREE.Group();
      group.name = `part-${id}`;
      group.position.copy(box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3()));
      arrangement.add(group);
      pivots.set(id, group);
      boxes.set(id, box);
    }
    arrangement.updateMatrixWorld(true);
    for (const id of PART_ORDER) {
      const group = pivots.get(id)!;
      for (const mesh of split[id]) {
        group.attach(mesh);
        mesh.castShadow = true;
        modelMeshes.push(mesh);
        meshModel.set(mesh, id);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!materialStates.has(m)) {
            materialStates.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite });
          }
        }
      }
    }
    arrangement.remove(assembly);

    for (const id of PART_ORDER) {
      const group = pivots.get(id)!;
      const size = boxes.get(id)!.getSize(new THREE.Vector3());
      const half = size.clone().multiplyScalar(0.5);
      // jangkar: tengah sisi atas; papan induk dipindah ke tepi depan agar tidak menumpuk dengan CPU/MEMORY/I-O
      const anchor = new THREE.Vector3(0, half.y + 0.02, id === "motherboard" ? half.z * 0.6 : 0);
      parts.push({
        id,
        label: MODEL_LAYOUT[id].label,
        color: MODEL_LAYOUT[id].color,
        group,
        anchor,
        half,
        occludes: id !== "motherboard",
      });
    }

    // pusatkan seluruh susunan di origin
    sm.modelRoot.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(arrangement, true);
    arrangement.position.sub(rawBox.getCenter(new THREE.Vector3()));
    sm.modelRoot.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(arrangement, true);
    const finalSize = finalBox.getSize(new THREE.Vector3());
    sm.floorY = finalBox.min.y;
    sm.arHalfExtent.copy(finalSize).multiplyScalar(0.5);
    arBaseScale = 0.5 / Math.max(finalSize.x, finalSize.z, 1e-6);

    // bayangan kontak lembut di bawah komposisi
    const catcher = new THREE.Mesh(
      new THREE.PlaneGeometry(finalSize.x * 1.15, finalSize.z * 1.15),
      new THREE.ShadowMaterial({ opacity: 0.35 })
    );
    catcher.name = "shadow-catcher";
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = finalBox.min.y - 0.005;
    catcher.receiveShadow = true;
    sm.modelRoot.add(catcher);

    for (const p of parts) sm.registerPart(p.id, p.group, p.half);
    sm.modelRoot.quaternion.copy(sm.homeQuaternion);
    sm.modelRoot.updateMatrixWorld(true);
    sm.captureHomeHull();
  }

  // ------------------------------------------------------------------
  // selection + dimming (unselected models stay visible at DIM_OPACITY)
  // ------------------------------------------------------------------

  function applyVisibility(): void {
    const dimmed = new Set<THREE.Material>();
    const active = new Set<THREE.Material>();
    for (const mesh of modelMeshes) {
      const id = meshModel.get(mesh);
      const isActive = selectedId === null || id === selectedId;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => (isActive ? active : dimmed).add(m));
    }
    active.forEach((m) => {
      const original = materialStates.get(m);
      if (!original) return;
      m.transparent = original.transparent;
      m.opacity = original.opacity;
      m.depthWrite = original.depthWrite;
      m.needsUpdate = true;
    });
    dimmed.forEach((m) => {
      const original = materialStates.get(m);
      if (!original) return;
      m.transparent = true;
      m.opacity = original.opacity * DIM_OPACITY;
      m.depthWrite = false;
      m.needsUpdate = true;
    });
  }

  // ------------------------------------------------------------------
  // tap-to-select (raycast) + gesture flag
  // ------------------------------------------------------------------

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function pickAt(clientX: number, clientY: number): ComponentCategory | null {
    const rect = host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, sm.activeCamera);
    const hit = raycaster.intersectObjects(modelMeshes, false)[0];
    return hit ? (meshModel.get(hit.object as THREE.Mesh) ?? null) : null;
  }
  sm.pickProvider = pickAt;
  sm.onAutoSelect = (id) => {
    viewer.select(id);
    cb.onAutoSelect?.(id as ComponentCategory);
  };

  let gestureActive = false;
  let gestureTimeout: ReturnType<typeof setTimeout> | null = null;
  const markGesture = () => {
    gestureActive = true;
    if (gestureTimeout) clearTimeout(gestureTimeout);
    gestureTimeout = setTimeout(() => {
      gestureActive = false;
      gestureTimeout = null;
    }, 250);
  };

  const cleanups: Array<() => void> = [];
  let activePointerCount = 0;
  let pointerDown: { id: number; x: number; y: number } | null = null;
  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions
  ) => {
    host.addEventListener(type, handler as EventListener, options);
    cleanups.push(() => host.removeEventListener(type, handler as EventListener));
  };

  listen("pointerdown", (event) => {
    markGesture();
    activePointerCount++;
    pointerDown = activePointerCount === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  });
  listen("pointermove", () => {
    if (activePointerCount > 0) markGesture();
  });
  listen("wheel", () => markGesture(), { passive: true });
  listen("pointerup", (event) => {
    activePointerCount = Math.max(0, activePointerCount - 1);
    if (!pointerDown || pointerDown.id !== event.pointerId) return;
    if (activePointerCount !== 0) {
      pointerDown = null;
      return;
    }
    const movement = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
    pointerDown = null;
    if (movement > 8) return; // a drag, not a tap
    const id = pickAt(event.clientX, event.clientY);
    if (id) cb.onModelPick?.(id);
  });
  listen("pointercancel", () => {
    activePointerCount = 0;
    pointerDown = null;
  });

  // ------------------------------------------------------------------
  // AR session
  // ------------------------------------------------------------------

  const session = new ARSession(sm, overlayRoot, () => arBaseScale, {
    onState: (s) => cb.onARState?.(s),
    onEnded: (e) => cb.onAREnded?.(e),
    onModeInfo: (i) => cb.onARInfo?.(i),
  });

  sm.setFrameCallback((frame) => {
    session.onFrame(frame);
    sm.updateLights();
    cb.onFrame?.();
  });

  // ------------------------------------------------------------------
  // public handles
  // ------------------------------------------------------------------

  const viewer: Viewer = {
    sm,
    parts,
    session,
    select(modelId) {
      selectedId = modelId;
      sm.setSelected(modelId);
      if (modelId) sm.setMode("individual");
      applyVisibility();
    },
    getSelected: () => selectedId,
    setMode(mode) {
      sm.setMode(mode);
      if (mode === "all") {
        selectedId = null;
        sm.setSelected(null);
        applyVisibility();
      }
    },
    getMode: () => sm.getMode(),
    zoom: (direction) => sm.zoom(direction),
    resetSelected() {
      if (!selectedId) return false;
      sm.resetParts([selectedId], true);
      return true;
    },
    resetAll() {
      sm.resetParts(undefined, true);
      sm.resetRoot();
    },
    resetView() {
      sm.resetView(true);
    },
    setViewInsets: (top, bottom, left, right, animate = true) => sm.setViewInsets(top, bottom, left, right, animate),
    isGestureActive: () => gestureActive,
    isARSupported: () => ARSession.isSupported(),
    isModelLoaded: () => modelLoaded,
    startPreviewCamera: () => sm.startCameraPreview(),
    dispose() {
      if (disposed) return;
      disposed = true;
      if (gestureTimeout) clearTimeout(gestureTimeout);
      cleanups.forEach((fn) => fn());
      cleanups.length = 0;
      session.dispose();
      sm.dispose();
      const textures = new Set<THREE.Texture>();
      for (const mesh of modelMeshes) {
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          for (const value of Object.values(m)) {
            if ((value as THREE.Texture | null)?.isTexture) textures.add(value as THREE.Texture);
          }
          m.dispose();
        }
      }
      textures.forEach((t) => t.dispose());
    },
  };

  // kick off loading; the viewer is usable immediately, models appear when assembled
  void loadModel().then((loaded) => {
    if (disposed) return;
    assemble(loaded);
    sm.refit(false);
    sm.start();
    cb.onReady?.();
  });

  return viewer;
}
