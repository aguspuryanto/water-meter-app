# WaterMeter — Audit Aplikasi (sebelum redesign)

## Stack
- Vite 8 + React 19 + TypeScript, Tailwind CSS 3, React Router 7
- Supabase (auth email/password + Postgres), TanStack Query 5
- recharts, lucide-react, date-fns, zod, react-hook-form (zod & RHF terpasang tapi belum dipakai)
- Deploy: Vercel (https://water-meter-app-pi.vercel.app/)

## Model data (Supabase)
| Tabel | Kolom | Catatan |
|---|---|---|
| `warga` | `id`, `blok`, `nama`, `created_at` | 1 warga = 1 rumah = 1 meter air. `blok` (mis. `B05`) berfungsi sebagai ID meter. |
| `meter_readings` | `id`, `warga_id`, `bulan`, `tahun`, `meteran`, `created_at` | Unik per (`warga_id`, `bulan`, `tahun`) — dipakai oleh `upsert`. |

Tidak ada tabel meter terpisah, tarif, peran/role, atau pengaturan. Semua pengguna yang login punya akses sama.

## Fitur yang ada
| Halaman | Fungsi |
|---|---|
| Login | Login Supabase email/password. **Tidak ada tombol logout.** |
| Dashboard | Grafik batang pemakaian per bulan + 3 kartu (total, rata-rata, bulan aktif). |
| Warga | Daftar warga (read-only). |
| Catat | Input meteran semua warga untuk satu bulan sekaligus, simpan semua (upsert). |
| Riwayat | Meteran per warga per bulan. |
| Laporan | Teks laporan WhatsApp: salin / kirim ke WA, toggle baris tebal. Aturan: blok 16, 21, 24 selalu `1`; pemakaian 0 ditulis `1`; data kosong ditulis `xx`. |

## Masalah yang ditemukan
**Data & logika**
1. **Halaman Warga menghapus seluruh data warga otomatis** bila jumlahnya 0 atau > 22, lalu mengisi ulang data awal. Akibatnya menambah warga ke-23 akan menghapus semua warga (dan bisa ikut menghapus riwayat meteran bila FK cascade).
2. **Definisi pemakaian tidak konsisten.** Dashboard menempatkan `meteran(bulan+1) − meteran(bulan)` di bulan tersebut; Laporan memakai `meteran(bulan) − meteran(bulan−1)`. Grafik Dashboard bergeser satu bulan dari Laporan. Dashboard juga mengabaikan tahun (data lintas tahun tercampur) dan mencetak `console.log` di dalam loop.
3. **Catat Meter:** tahun di-hardcode `2026`; mengosongkan input menyimpan nilai `0`; tidak ada validasi terhadap meteran sebelumnya; memuat data dengan N+1 query (satu query per warga).
4. **Laporan:** periode Januari selalu `xx` (bulan Desember tahun lalu tidak dibaca); di bulan Januari periode default menjadi Desember tahun berjalan (belum ada data).
5. `readingApi.getAll` tidak dipaginasi — Supabase membatasi 1.000 baris per request (≈ 4 tahun data untuk 22 rumah).
6. Riwayat mengurutkan array cache React Query secara langsung (mutasi data cache).

**UI/UX**
- Tidak ada design system: style template Vite (`index.css`, `App.css`) bercampur dengan Tailwind, `#root` dibatasi 1126px dengan teks rata tengah.
- Hanya bottom nav; tidak ada layout desktop, judul halaman, breadcrumb, atau pencarian.
- Loading berupa teks polos, tanpa empty state, error state, atau toast (memakai `alert()`).
- Input meteran kecil, tanpa keyboard numerik, tanpa info meteran bulan lalu.
- Tidak ada PWA (manifest, service worker, ikon), tidak ada dukungan offline.
- 11 error ESLint (`any`), bundle tunggal 907 KB.

## Keputusan redesign
- Tidak ada perubahan skema database atau endpoint. Semua akses tetap lewat `src/services/api.ts`.
- Satu definisi pemakaian di seluruh aplikasi: **pemakaian bulan M = meteran M − meteran bulan sebelumnya** (lintas tahun). Sama dengan Laporan.
- Aturan khusus Laporan WA (blok 16/21/24 = 1, 0 → 1, `xx`) tetap, hanya berlaku di teks laporan.
- Auto-seed yang menghapus data diganti tombol "Impor data awal" yang hanya muncul saat daftar warga kosong (tanpa menghapus apa pun).
- "Manajemen meter" digabung ke detail warga, karena satu rumah = satu meter (blok = ID meter).
- Analitik harian tidak dibuat: data hanya bulanan.
