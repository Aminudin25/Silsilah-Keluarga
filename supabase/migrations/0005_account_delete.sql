-- 0005_account_delete.sql — akun bisa dihapus tanpa menghapus data silsilah
-- Jalankan SETELAH 0004_add_parent.sql.
--
-- created_by merujuk ke auth.users tanpa aturan on delete, sehingga akun yang
-- pernah menambah orang/foto/cerita tidak bisa dihapus. Sekarang created_by
-- cukup dikosongkan; datanya tetap ada.

alter table person drop constraint if exists person_created_by_fkey;
alter table person add constraint person_created_by_fkey
  foreign key (created_by) references auth.users(id) on delete set null;

alter table media drop constraint if exists media_created_by_fkey;
alter table media add constraint media_created_by_fkey
  foreign key (created_by) references auth.users(id) on delete set null;

alter table story drop constraint if exists story_created_by_fkey;
alter table story add constraint story_created_by_fkey
  foreign key (created_by) references auth.users(id) on delete set null;
