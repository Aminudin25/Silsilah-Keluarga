-- Menjadikan satu akun sebagai super admin pertama.
-- Langkah:
--   1. Supabase Dashboard > Authentication > Users > "Add user" (atau Invite)
--      dengan email Anda. Pendaftaran publik sebaiknya dimatikan di
--      Authentication > Sign In / Providers.
--   2. Ganti email di bawah, lalu jalankan di SQL Editor.

insert into profile (user_id, role)
select id, 'super_admin'
from auth.users
where email = 'GANTI_DENGAN_EMAIL_ANDA'
on conflict (user_id) do update set role = 'super_admin';
