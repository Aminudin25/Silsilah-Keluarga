-- 0003_photos.sql — foto profil di Supabase Storage (bucket privat)
-- Jalankan SETELAH 0002_security.sql.
--
-- Berkas disimpan sebagai photos/<person_id>/<acak>.webp. Folder pertama
-- menentukan orangnya, jadi hak tulis mengikuti cabang (in_branch), sama
-- seperti mengubah data orang itu. Semua anggota boleh melihat; aplikasi
-- memakai tautan bertanda tangan yang berlaku sementara.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- id orang dari nama berkas; null bila folder pertama bukan uuid
create or replace function photo_person(object_name text) returns uuid
language sql immutable set search_path = public as $$
  select case
    when split_part(object_name, '/', 1)
         ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 1)::uuid
  end;
$$;

revoke all on function photo_person(text) from public, anon;
grant execute on function photo_person(text) to authenticated;

create policy photos_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and is_member());

create policy photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and photo_person(name) is not null
    and in_branch(photo_person(name))
  );

create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and photo_person(name) is not null and in_branch(photo_person(name)))
  with check (bucket_id = 'photos' and photo_person(name) is not null and in_branch(photo_person(name)));

create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and photo_person(name) is not null and in_branch(photo_person(name)));
