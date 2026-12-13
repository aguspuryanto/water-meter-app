# water-meter-app
WaterMeter - Sistem Pencatat Meteran Air Warga

## Menjalankan
```bash
npm install
# .env: VITE_SUPABASE_URL=...  VITE_SUPABASE_ANON_KEY=...
npm run dev      # development
npm run build    # typecheck + build ke dist/ (sekaligus membuat service worker)
npm run lint
```

## Struktur
| Folder | Isi |
|---|---|
| `src/pages` | Dashboard, Catat Meter (daftar + form per rumah), Warga & detail, Riwayat, Laporan (WA + rekap/CSV), Akun |
| `src/components/ui` | Komponen dasar: Button, Card, StatCard, DataTable, Modal/ConfirmDialog, Toast, SearchInput, filter & period picker, Skeleton, EmptyState, StatusBadge |
| `src/components/layout` | AppLayout, AppSidebar (desktop), AppHeader, MobileNavigation, GlobalSearch (Ctrl K), SyncIndicator |
| `src/components/domain` | MeterReadingForm, ConsumptionChart, WargaForm, dialog hapus, kartu instal |
| `src/lib` | `usage.ts` (perhitungan pemakaian), `reading.ts` (validasi), `offlineQueue.ts` + `sync.ts` (antrean offline), `pwa.ts` |
| `src/index.css`, `tailwind.config.js` | Design token (CSS variables) dan kelas komponen |

## Aturan data
- Pemakaian bulan M = meteran M − meteran bulan sebelumnya (lintas tahun).
- Meteran baru tidak boleh lebih kecil dari meteran sebelumnya (atau lebih besar dari bulan sesudahnya saat mengoreksi bulan lama).
- Laporan WA: blok 16, 21, 24 selalu `1`; pemakaian 0 ditulis `1`; data kosong `xx`.

## PWA & offline
- `public/manifest.webmanifest`, ikon di `public/` (buat ulang dengan `node scripts/generate-icons.mjs`).
- `public/sw.js` menyimpan app shell; daftar file diisi otomatis saat build (`vite.config.ts`). Service worker hanya aktif di build produksi.
- Saat offline, pencatatan meter disimpan di perangkat (localStorage) dan dikirim otomatis saat online. Jika nilai di server berubah sementara itu, aplikasi menandai **konflik** dan petugas memilih nilai yang benar di halaman Akun.

Audit sebelum redesign: [docs/AUDIT.md](docs/AUDIT.md).
