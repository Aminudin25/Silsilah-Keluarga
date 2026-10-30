-- 0001_schema.sql — tabel inti silsilah keluarga

create type app_role as enum ('super_admin', 'admin', 'member');
create type gender_t as enum ('L', 'P');
create type date_precision as enum ('day', 'month', 'year', 'unknown');
create type marriage_status as enum ('married', 'divorced', 'widowed');

-- Data yang terlihat oleh semua anggota yang sudah login
create table person (
  id               uuid primary key default gen_random_uuid(),
  full_name        text not null,
  nickname         text,
  gender           gender_t,
  birth_year       int,
  death_date       date,
  death_precision  date_precision not null default 'unknown',
  is_living        boolean not null default true,
  photo_path       text,
  bio              text,
  verified         boolean not null default false,
  created_by       uuid references auth.users(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Data sensitif: tanggal lahir lengkap, kota/alamat, kontak
create table person_private (
  person_id        uuid primary key references person(id) on delete cascade,
  birth_date       date,
  birth_precision  date_precision not null default 'unknown',
  city             text,
  phone            text
);

create table parent_child (
  parent_id uuid not null references person(id) on delete cascade,
  child_id  uuid not null references person(id) on delete cascade,
  primary key (parent_id, child_id),
  check (parent_id <> child_id)
);
create index parent_child_child_idx on parent_child (child_id);

create table marriage (
  id          uuid primary key default gen_random_uuid(),
  person_a    uuid not null references person(id) on delete cascade,
  person_b    uuid not null references person(id) on delete cascade,
  status      marriage_status not null default 'married',
  start_year  int,
  end_year    int,
  check (person_a <> person_b)
);
create unique index marriage_pair_uq
  on marriage (least(person_a, person_b), greatest(person_a, person_b));
create index marriage_a_idx on marriage (person_a);
create index marriage_b_idx on marriage (person_b);

create table media (
  id         uuid primary key default gen_random_uuid(),
  path       text not null,
  caption    text,
  taken_year int,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table media_person (
  media_id  uuid references media(id) on delete cascade,
  person_id uuid references person(id) on delete cascade,
  primary key (media_id, person_id)
);

create table story (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  body       text not null,
  year       int,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table story_person (
  story_id  uuid references story(id) on delete cascade,
  person_id uuid references person(id) on delete cascade,
  primary key (story_id, person_id)
);

create table profile (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  role           app_role not null default 'member',
  person_id      uuid references person(id) on delete set null,
  branch_root_id uuid references person(id) on delete set null,
  check (role <> 'admin' or branch_root_id is not null)
);

-- updated_at otomatis
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger person_updated_at before update on person
for each row execute function set_updated_at();
