# GARML AR Modul 2 — Computer System Bus (tampilan mengikuti Modul 8)

Lapisan tampilan dan interaksi Modul 2 dibangun ulang dari mesin AR Modul 8. Aset dan materi Modul 2 tidak diubah.

## Tidak berubah (sumber: ZIP Modul 2)
* `public/motherboard__components.glb` — byte-identik dengan ZIP Modul 2 (SHA-256 sama).
* `src/types.ts` — 4 komponen (CPU, MEMORY, I/O, MOTHERBOARD), urutan, filter (ALL + 4), dan seluruh teks Info Message.
* `package.json` / `package-lock.json` — framework dan dependensi sama (three ^0.186.1, Vite, TypeScript).

## Perubahan
| File | Perubahan |
|---|---|
| `src/ar/scene.ts`, `session.ts` | Disalin dari Modul 8 (renderer, lampu, arcball, pan/zoom, view insets, WebXR, mode cadangan). Hanya teks log `MODUL8` → `MODUL2`. |
| `src/ar/hotspots.ts` | Dari Modul 8; satu tambahan: bagian `occludes: false` (motherboard) tidak dihitung sebagai penghalang hotspot lain. |
| `src/ar/config.ts` | Warna, orientasi `HOME_EULER`, `DIM_OPACITY`, batas zoom dari Modul 8; label dari `COMPONENTS`. |
| `src/ar/partition.ts` (baru) | Membagi mesh GLB menjadi 4 bagian berdasarkan nama node/material nyata. |
| `src/ar/engine.ts` | Dari Modul 8, tetapi memuat satu GLB, merebahkannya (rotasi X −90°, skala ke 6 satuan), lalu membuat pivot per bagian pada pose rakitan asli. |
| `src/main.ts` | Dari Modul 8: pill navigasi, Reset View / Mulai AR, badge mode, gesture hints, panel ALUR URUTAN KOMPONEN, panel info, HUD AR. Panel info menampilkan HTML materi `types.ts` apa adanya. |
| `src/style.css`, `index.html`, `vite.config.ts` | Dari Modul 8 (+ aturan `strong`, judul, `lang="id"`). |

File lama Modul 2 (`src/UIOverlay.ts`, `src/three/*`) tidak lagi dipakai aplikasi; dibiarkan, tidak dihapus.

## Pembagian komponen pada satu GLB
GLB berisi satu motherboard rakitan, jadi susunan Modul 2 dipertahankan (tidak "dipisah renggang" seperti tiga GLB Modul 8).
* CPU → node `CPU` (CPULidM + CPU_BaseM): 2 mesh
* MEMORY → node `RAM`, `RAM1`, `RAM2`, `RAM3`: 24 mesh
* I/O → mesh bermaterial USB*, Audio*, VideoPort*, I_O_Cover: 25 mesh
* MOTHERBOARD → sisanya, termasuk soket CPU, slot M.2, chip, kapasitor: 669 mesh (total 720 = seluruh mesh GLB)

Catatan: logika lama menebak kategori dengan regex nama (mis. kapasitor terbaca "I/O", chip papan terbaca "CPU"). Pembagian baru memakai nama komponen sebenarnya agar ketukan/seleksi cocok dengan materinya.

## Warna (palet Modul 8)
CPU `#38bdf8`, MEMORY `#fb923c`, MOTHERBOARD `#34d399` (padanan CPU / RAM / papan sirkuit Modul 8), I/O `#a78bfa` (Modul 8 tidak punya padanan I/O; dipilih dari palet level-400 yang sama).

## Menjalankan
`npm install` → `npm run dev` atau `npm run build` (hasil di `dist/`). Kamera dan WebXR butuh HTTPS atau localhost.
