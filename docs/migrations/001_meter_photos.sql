-- Foto bukti angka meter.
-- Jalankan sekali di Supabase Dashboard → SQL Editor.
-- Aman dijalankan ulang.

-- 1. Kolom path foto di meter_readings (opsional, boleh kosong)
alter table public.meter_readings
  add column if not exists foto_path text;

-- 2. Bucket privat untuk foto (diakses lewat signed URL, tidak publik)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meter-photos', 'meter-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 3. Hanya pengguna yang login (petugas) yang boleh melihat dan mengelola foto
drop policy if exists "meter photos: read" on storage.objects;
create policy "meter photos: read" on storage.objects
  for select to authenticated using (bucket_id = 'meter-photos');

drop policy if exists "meter photos: upload" on storage.objects;
create policy "meter photos: upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'meter-photos');

drop policy if exists "meter photos: update" on storage.objects;
create policy "meter photos: update" on storage.objects
  for update to authenticated using (bucket_id = 'meter-photos');

drop policy if exists "meter photos: delete" on storage.objects;
create policy "meter photos: delete" on storage.objects
  for delete to authenticated using (bucket_id = 'meter-photos');
