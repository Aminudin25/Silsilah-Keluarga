-- 0002_security.sql — fungsi bantu, RLS, dan RPC penulisan
-- Jalankan SETELAH 0001_schema.sql.

---------------------------------------------------------------
-- Fungsi bantu (security definer: membaca profile tanpa RLS)
---------------------------------------------------------------
create or replace function is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profile where user_id = auth.uid());
$$;

create or replace function is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profile where user_id = auth.uid() and role = 'super_admin'
  );
$$;

-- true bila target ada di cabang admin (keturunan akar cabang + pasangan),
-- atau bila pemanggil adalah super admin.
create or replace function in_branch(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  with recursive me as (
    select role, branch_root_id from profile where user_id = auth.uid()
  ),
  descendants(id) as (
    select branch_root_id from me
      where role = 'admin' and branch_root_id is not null
    union
    select pc.child_id
      from parent_child pc join descendants d on pc.parent_id = d.id
  ),
  branch_all as (
    select id from descendants
    union
    select case when m.person_a = d.id then m.person_b else m.person_a end
      from marriage m join descendants d on d.id in (m.person_a, m.person_b)
  )
  select exists (select 1 from me where role = 'super_admin')
      or exists (select 1 from branch_all where id = target);
$$;

revoke all on function is_member(), is_super_admin(), in_branch(uuid) from public, anon;
grant execute on function is_member(), is_super_admin(), in_branch(uuid) to authenticated;

---------------------------------------------------------------
-- Aktifkan RLS
---------------------------------------------------------------
alter table person         enable row level security;
alter table person_private enable row level security;
alter table parent_child   enable row level security;
alter table marriage       enable row level security;
alter table media          enable row level security;
alter table media_person   enable row level security;
alter table story          enable row level security;
alter table story_person   enable row level security;
alter table profile        enable row level security;

---------------------------------------------------------------
-- profile: pengguna melihat barisnya sendiri; hanya super admin mengubah
---------------------------------------------------------------
create policy profile_select on profile for select to authenticated
  using (user_id = auth.uid() or is_super_admin());
create policy profile_write on profile for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

---------------------------------------------------------------
-- person
---------------------------------------------------------------
create policy person_select on person for select to authenticated
  using (is_member());
create policy person_insert on person for insert to authenticated
  with check (is_super_admin());
create policy person_update on person for update to authenticated
  using (in_branch(id)) with check (in_branch(id));
create policy person_delete on person for delete to authenticated
  using (is_super_admin());

---------------------------------------------------------------
-- person_private: hanya yang berhak (atau orangnya sudah wafat)
---------------------------------------------------------------
create policy person_private_select on person_private for select to authenticated
  using (
    in_branch(person_id)
    or exists (
      select 1 from profile
      where user_id = auth.uid() and person_id = person_private.person_id
    )
    or (
      is_member()
      and exists (
        select 1 from person p
        where p.id = person_private.person_id and p.is_living = false
      )
    )
  );
create policy person_private_write on person_private for all to authenticated
  using (in_branch(person_id)) with check (in_branch(person_id));

---------------------------------------------------------------
-- parent_child & marriage
-- Insert langsung hanya super admin; admin lewat RPC di bawah.
---------------------------------------------------------------
create policy parent_child_select on parent_child for select to authenticated
  using (is_member());
create policy parent_child_insert on parent_child for insert to authenticated
  with check (is_super_admin());
create policy parent_child_delete on parent_child for delete to authenticated
  using (in_branch(parent_id) and in_branch(child_id));

create policy marriage_select on marriage for select to authenticated
  using (is_member());
create policy marriage_insert on marriage for insert to authenticated
  with check (is_super_admin());
create policy marriage_update on marriage for update to authenticated
  using (in_branch(person_a) and in_branch(person_b))
  with check (in_branch(person_a) and in_branch(person_b));
create policy marriage_delete on marriage for delete to authenticated
  using (in_branch(person_a) and in_branch(person_b));

---------------------------------------------------------------
-- media & story (disederhanakan; disempurnakan di Fase 3)
---------------------------------------------------------------
create policy media_select on media for select to authenticated using (is_member());
create policy media_write  on media for all to authenticated
  using (is_super_admin()) with check (is_super_admin());
create policy media_person_select on media_person for select to authenticated using (is_member());
create policy media_person_write  on media_person for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

create policy story_select on story for select to authenticated using (is_member());
create policy story_write  on story for all to authenticated
  using (is_super_admin()) with check (is_super_admin());
create policy story_person_select on story_person for select to authenticated using (is_member());
create policy story_person_write  on story_person for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

---------------------------------------------------------------
-- RPC penulisan (security definer, memeriksa cabang)
---------------------------------------------------------------
create or replace function add_child(
  p_parent       uuid,
  p_full_name    text,
  p_nickname     text default null,
  p_gender       gender_t default null,
  p_birth_year   int default null,
  p_is_living    boolean default true,
  p_other_parent uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
begin
  if not in_branch(p_parent) then
    raise exception 'Tidak diizinkan: orang tua berada di luar cabang Anda'
      using errcode = '42501';
  end if;
  if p_other_parent is not null and not in_branch(p_other_parent) then
    raise exception 'Tidak diizinkan: orang tua kedua berada di luar cabang Anda'
      using errcode = '42501';
  end if;

  insert into person (full_name, nickname, gender, birth_year, is_living, created_by)
  values (trim(p_full_name), p_nickname, p_gender, p_birth_year, p_is_living, auth.uid())
  returning id into new_id;

  insert into parent_child (parent_id, child_id) values (p_parent, new_id);
  if p_other_parent is not null then
    insert into parent_child (parent_id, child_id) values (p_other_parent, new_id);
  end if;

  return new_id;
end $$;

create or replace function add_spouse(
  p_person      uuid,
  p_full_name   text,
  p_nickname    text default null,
  p_gender      gender_t default null,
  p_birth_year  int default null,
  p_is_living   boolean default true,
  p_start_year  int default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
begin
  if not in_branch(p_person) then
    raise exception 'Tidak diizinkan: orang ini berada di luar cabang Anda'
      using errcode = '42501';
  end if;

  insert into person (full_name, nickname, gender, birth_year, is_living, created_by)
  values (trim(p_full_name), p_nickname, p_gender, p_birth_year, p_is_living, auth.uid())
  returning id into new_id;

  insert into marriage (person_a, person_b, start_year)
  values (p_person, new_id, p_start_year);

  return new_id;
end $$;

revoke all on function add_child(uuid, text, text, gender_t, int, boolean, uuid) from public, anon;
revoke all on function add_spouse(uuid, text, text, gender_t, int, boolean, int) from public, anon;
grant execute on function add_child(uuid, text, text, gender_t, int, boolean, uuid) to authenticated;
grant execute on function add_spouse(uuid, text, text, gender_t, int, boolean, int) to authenticated;
