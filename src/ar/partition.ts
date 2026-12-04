// Membagi scene graph GLB Modul 2 menjadi empat bagian sesuai COMPONENTS (CPU, MEMORY, I/O,
// MOTHERBOARD). Pembagian memakai NAMA node/material yang benar-benar ada di GLB:
//   • CPU         → node "CPU" (CPULidM + CPU_BaseM)
//   • MEMORY      → node "RAM", "RAM1", "RAM2", "RAM3"
//   • I/O         → mesh USB*, Audio*, VideoPort*, I_O_Cover (panel belakang)
//   • MOTHERBOARD → semua mesh sisanya (papan, soket CPU, slot, M.2, chip, kapasitor)
import * as THREE from "three";
import type { ComponentCategory } from "../types";

export const PART_ORDER: ComponentCategory[] = ["cpu", "memory", "io", "motherboard"];

const CPU_NODE = /^cpu$/i;
const RAM_NODE = /^ram(?:1|2|3)?$/i;
const IO_NAME = /(usb|audio|videoport|ethernet|hdmi|rj45|i_o_cover)/i;

export function categoryOfMesh(mesh: THREE.Object3D): ComponentCategory {
  let current: THREE.Object3D | null = mesh;
  let io = false;
  while (current) {
    const name = current.name;
    if (CPU_NODE.test(name)) return "cpu";
    if (RAM_NODE.test(name)) return "memory";
    if (IO_NAME.test(name)) io = true;
    current = current.parent;
  }
  return io ? "io" : "motherboard";
}

export function partitionMeshes(root: THREE.Object3D): Record<ComponentCategory, THREE.Mesh[]> {
  const result: Record<ComponentCategory, THREE.Mesh[]> = { cpu: [], memory: [], io: [], motherboard: [] };
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) result[categoryOfMesh(mesh)].push(mesh);
  });
  return result;
}
