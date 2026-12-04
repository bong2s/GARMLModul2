// Konfigurasi komposisi scene GARML AR Modul 2.
//
// Seluruh nilai tampilan (warna aksen, orientasi "meja dilihat dari atas", opacity redup,
// batas zoom per bagian) mengikuti `config.ts` Modul 8. Yang berbeda hanya isi:
// Modul 2 memakai SATU GLB (motherboard__components.glb) yang dibagi menjadi empat bagian
// (CPU, MEMORY, I/O, MOTHERBOARD) saat runtime. File GLB tidak diubah.

import { COMPONENTS, type ComponentCategory } from "../types";

export interface ModelLayout {
  /** Nama tampilan untuk label hotspot dan navigasi atas (dari COMPONENTS Modul 2). */
  label: string;
  /** Warna aksen titik, label, garis penghubung, dan panel info. */
  color: string;
}

// Palet aksen level-400 yang sama dengan Modul 8 (sky / orange / emerald), ditambah
// violet-400 untuk I/O karena Modul 8 tidak punya padanan komponen I/O.
const COLORS: Record<ComponentCategory, string> = {
  cpu: "#38bdf8",
  memory: "#fb923c",
  io: "#a78bfa",
  motherboard: "#34d399",
};

export const MODEL_LAYOUT: Record<ComponentCategory, ModelLayout> = Object.fromEntries(
  COMPONENTS.map((c) => [c.category, { label: c.label, color: COLORS[c.category] }])
) as Record<ComponentCategory, ModelLayout>;

/** Panjang sisi terpanjang GLB setelah dinormalisasi (satuan scene). */
export const ASSEMBLY_TARGET_SIZE = 6;

/** Rotasi sekitar X agar papan (yang berdiri tegak di GLB asli: sisi tipis = Z, komponen menghadap +Z) rebah datar seperti model Modul 8. */
export const ASSEMBLY_ROTATE_X = -Math.PI / 2;

/** Orientasi "meja dilihat dari atas" pada pratinjau (sama dengan Modul 8). */
export const HOME_EULER = { x: 0.62, y: -0.42, order: "YXZ" as const };

/** Faktor opacity untuk bagian yang tidak dipilih (tetap terlihat). */
export const DIM_OPACITY = 0.35;

/** Batas zoom manual per bagian (relatif terhadap skala awal) dan langkah per klik. */
export const PART_SCALE_MIN = 0.25;
export const PART_SCALE_MAX = 4;
export const ZOOM_STEP = 1.15;
