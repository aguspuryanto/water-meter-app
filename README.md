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
| `src/lib` | `usage.ts` (perhitungan pemakaian), `reading.ts` (validasi), `offlineQueue.ts` + `sync.ts` (antrean offline), `backgroundSync.ts` + `idb.ts` (kirim di latar belakang), `pwa.ts` |
| `src/index.css`, `tailwind.config.js` | Design token (CSS variables) dan kelas komponen |

## Aturan data
- Pemakaian bulan M = meteran M − meteran bulan sebelumnya (lintas tahun).
- Meteran baru tidak boleh lebih kecil dari meteran sebelumnya (atau lebih besar dari bulan sesudahnya saat mengoreksi bulan lama).
- Rumah tidak memakai air (default B16, B21, B24; diatur di Akun, tersimpan di `app_settings` kunci `rumah_tanpa_air`): tidak wajib dicatat, dilewati saat "Lanjut", tidak ditandai lonjakan, dan di Laporan WA selalu `1`.
- Laporan WA: pemakaian 0 ditulis `1`; data kosong `xx`.

## Foto bukti meter
- Jalankan sekali [docs/migrations/001_meter_photos.sql](docs/migrations/001_meter_photos.sql) di Supabase → SQL Editor (kolom `meter_readings.foto_path` + bucket privat `meter-photos`).
- Foto opsional. Foto dikecilkan di HP (maks. 1280 px, JPEG) sebelum di-upload, dan tampil lewat signed URL (berlaku 1 jam).
- Saat offline, foto disimpan di IndexedDB dan di-upload bersama angkanya saat sinkronisasi.
- Bila pemakaian melonjak (≥ 2× rata-rata 6 bulan rumah itu dan ≥ 10 m³ di atasnya), form menyarankan petugas mengambil foto.

## Pemakaian tidak wajar
- Jalankan sekali [docs/migrations/002_cek_lonjakan.sql](docs/migrations/002_cek_lonjakan.sql) (kolom `dicek_at`, `dicek_oleh`, `catatan_cek` + tabel `app_settings`).
- **Lonjakan**: pemakaian ≥ *kelipatan* × rata-rata 6 bulan rumah itu **dan** ≥ *selisih minimum* m³ di atas rata-ratanya. Default 2× dan 10 m³; diatur di Akun → Deteksi pemakaian tidak wajar (berlaku untuk semua petugas). Tanpa tabel `app_settings`, aplikasi memakai default.
- **Meteran turun**: pemakaian negatif (sudah ditolak saat input baru).
- Di Dashboard → Perlu dicek, petugas bisa **Tandai sudah dicek** dengan catatan. Tanda dicek otomatis hilang bila angka meterannya diubah.

## PWA & offline
- `public/manifest.webmanifest`, ikon di `public/` (buat ulang dengan `node scripts/generate-icons.mjs`).
- `public/sw.js` menyimpan app shell; daftar file diisi otomatis saat build (`vite.config.ts`). Service worker hanya aktif di build produksi.
- Saat offline, pencatatan meter disimpan di perangkat (localStorage) dan dikirim otomatis saat online. Jika nilai di server berubah sementara itu, aplikasi menandai **konflik** dan petugas memilih nilai yang benar di halaman Akun.
- **Background Sync** (Chrome/Edge, termasuk Android): antrean dikirim service worker (`public/sw.js`) saat sinyal kembali, juga ketika aplikasi sudah ditutup. Service worker hanya memakai token login yang masih berlaku (±1 jam) dan tidak pernah memperbarui login; jika token kedaluwarsa, pengiriman menunggu aplikasi dibuka. Konflik tidak diputuskan di latar belakang. Browser lain (Safari/iOS, Firefox) tetap mengirim saat aplikasi dibuka. URL Supabase dan anon key disisipkan ke `sw.js` saat build dari `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

Audit sebelum redesign: [docs/AUDIT.md](docs/AUDIT.md).
