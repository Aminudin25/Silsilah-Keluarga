-- 0006_birth_order.sql — urutan anak ("anak ke-")
-- Jalankan SETELAH 0005_account_delete.sql, dan SEBELUM kode yang membaca
-- kolom ini dideploy (aplikasi memilih kolom birth_order secara eksplisit).
--
-- Boleh kosong: aplikasi lalu mengurutkan menurut tahun lahir, kemudian
-- urutan pendaftaran (created_at). Diubah lewat kebijakan person_update yang
-- sudah ada (super admin, atau admin di cabangnya).

alter table person add column if not exists birth_order smallint
  check (birth_order between 1 and 30);
