export type ComponentCategory = 'cpu' | 'memory' | 'io' | 'motherboard'

export interface ComponentInfo {
  category: ComponentCategory
  label: string
  shortLabel: string
  description: string
  position: [number, number, number]
}

export interface CategoryFilter {
  id: ComponentCategory | 'all'
  label: string
  count: number
}

export const COMPONENTS: ComponentInfo[] = [
  {
    category: 'cpu',
    label: 'CPU',
    shortLabel: 'CPU',
    description: '<strong>Perancangan kinerja dan evolusi prosesor</strong><p>Bagian ini membahas CPU dalam konteks sejarah dan evolusi komputer, perancangan kinerja, serta hubungan prosesor dengan sistem interkoneksi.</p><p><strong>Evolusi Pentium:</strong> gunakan bagian ini untuk meninjau perkembangan keluarga prosesor Pentium sebagai contoh evolusi CPU.</p><p><strong>Evolusi PowerPC:</strong> gunakan bagian ini untuk membandingkan contoh jalur evolusi arsitektur prosesor PowerPC.</p><p><strong>Studi kasus:</strong> amati bagaimana keputusan perancangan kinerja prosesor memengaruhi hubungan CPU dengan memory dan I/O.</p>',
    position: [0.1, 0.12, 0.02],
  },
  {
    category: 'memory',
    label: 'MEMORY',
    shortLabel: 'MEMORY',
    description: '<strong>Memori komputer</strong><p>Materi yang relevan mencakup internal memory, primary memory, cache, serta RAM dan ROM.</p><p>Materi juga membedakan external memory, HDD, RAID, optical memory, dan magnetic tape/LTO sebagai topik penyimpanan. Gunakan kategori ini untuk menghubungkan memori dengan kebutuhan CPU tanpa menambahkan materi di luar sumber belajar.</p>',
    position: [0.31, 0.18, 0.06],
  },
  {
    category: 'io',
    label: 'I/O',
    shortLabel: 'I/O',
    description: '<strong>Input / Output dan interkoneksi</strong><p>I/O dibahas sebagai bagian dari hubungan antarbagian komputer: CPU, memory, dan perangkat I/O saling terhubung melalui jalur interkoneksi.</p><p><strong>Studi kasus:</strong> gunakan hotspot ini untuk mengikuti jalur komunikasi dari perangkat I/O menuju sistem, tanpa memisahkannya dari pembahasan system bus.</p>',
    position: [0.75, 0.28, -0.12],
  },
  {
    category: 'motherboard',
    label: 'MOTHERBOARD',
    shortLabel: 'MOTHERBOARD',
    description: '<strong>Platform sistem dan System Bus</strong><p>Motherboard menjadi platform yang mempertemukan CPU, memory, dan I/O. Jalur, slot, dan konektor pada board mendukung hubungan antarbagian tersebut.</p><p>Gunakan bagian ini untuk merangkum System Bus dan keterkaitan komponen dalam studi kasus sistem komputer. PCI dan Futurebus+ tetap dipelajari sebagai topik interkoneksi yang relevan.</p><p><strong>Catatan:</strong> M.2 bukan hal yang sama dengan PCI. M.2 adalah bentuk faktor/keluarga antarmuka; sebagian perangkat M.2 menggunakan PCIe/NVMe.</p>',
    position: [0.45, 0.24, 0],
  },
]

export const CATEGORIES: CategoryFilter[] = [
  { id: 'all', label: 'ALL', count: 4 },
  { id: 'cpu', label: 'CPU', count: 1 },
  { id: 'memory', label: 'MEMORY', count: 1 },
  { id: 'io', label: 'I/O', count: 1 },
  { id: 'motherboard', label: 'MOTHERBOARD', count: 1 },
]
