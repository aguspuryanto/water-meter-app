-- Status "sudah dicek" untuk pemakaian tidak wajar + batas lonjakan yang bisa diatur.
-- Jalankan sekali di Supabase Dashboard → SQL Editor.
-- Aman dijalankan ulang.

-- 1. Tanda "sudah dicek" per pencatatan meter
alter table public.meter_readings
  add column if not exists dicek_at timestamptz,
  add column if not exists dicek_oleh text,
  add column if not exists catatan_cek text;

-- 2. Pengaturan aplikasi (dipakai bersama oleh semua petugas)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.app_settings enable row level security;

drop policy if exists "app_settings: read" on public.app_settings;
create policy "app_settings: read" on public.app_settings
  for select to authenticated using (true);

drop policy if exists "app_settings: insert" on public.app_settings;
create policy "app_settings: insert" on public.app_settings
  for insert to authenticated with check (true);

drop policy if exists "app_settings: update" on public.app_settings;
create policy "app_settings: update" on public.app_settings
  for update to authenticated using (true);

-- 3. Nilai awal: lonjakan = pemakaian >= 2x rata-rata 6 bulan rumah itu DAN >= 10 m3 di atas rata-rata
insert into public.app_settings (key, value)
values ('deteksi_lonjakan', '{"kali": 2, "min_m3": 10}')
on conflict (key) do nothing;
