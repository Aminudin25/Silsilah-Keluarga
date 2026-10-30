-- 0004_add_parent.sql — menyambungkan anak yang sudah ada ke orang tua keduanya
-- Jalankan SETELAH 0003_photos.sql.
--
-- Contoh kasus: anak ditambahkan dari profil ayah tanpa memilih ibunya, jadi
-- hanya tercatat sebagai anak ayah. Fungsi ini menambahkan ibunya sebagai
-- orang tua kedua. Admin cabang tidak bisa insert langsung ke parent_child,
-- jadi aturannya diperiksa di sini (seperti add_child).

create or replace function add_parent(p_child uuid, p_parent uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Orang tua harus di cabang pemanggil. Anaknya boleh di luar cabang selama
  -- salah satu orang tuanya yang sekarang ada di cabang (anak yang ditambahkan
  -- lewat menantu belum terhitung keturunan sebelum disambungkan).
  if not in_branch(p_parent) or not (
    in_branch(p_child)
    or exists (
      select 1 from parent_child where child_id = p_child and in_branch(parent_id)
    )
  ) then
    raise exception 'Tidak diizinkan: orang ini berada di luar cabang Anda'
      using errcode = '42501';
  end if;

  if exists (select 1 from parent_child where parent_id = p_parent and child_id = p_child) then
    return; -- sudah tersambung
  end if;

  if (select count(*) from parent_child where child_id = p_child) >= 2 then
    raise exception 'Tidak diizinkan: anak ini sudah punya dua orang tua';
  end if;

  -- Orang tua tidak boleh keturunan si anak (silsilah jadi berputar).
  if p_parent = p_child or exists (
    with recursive turunan(id) as (
      select child_id from parent_child where parent_id = p_child
      union
      select pc.child_id from parent_child pc join turunan t on pc.parent_id = t.id
    )
    select 1 from turunan where id = p_parent
  ) then
    raise exception 'Tidak diizinkan: orang tua tidak boleh keturunan anak ini';
  end if;

  insert into parent_child (parent_id, child_id) values (p_parent, p_child);
end $$;

revoke all on function add_parent(uuid, uuid) from public, anon;
grant execute on function add_parent(uuid, uuid) to authenticated;
