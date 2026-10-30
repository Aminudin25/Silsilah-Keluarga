# Silsilah Keluarga Besar

Website silsilah keluarga yang privat (hanya untuk anggota yang diundang).
Next.js (App Router) + TypeScript + Tailwind, dengan Supabase (Postgres, Auth, Storage).

Status: **Fase 0 — fondasi** (login kode email, skema database, RLS, fungsi penulisan).
Pohon, profil, dan form admin menyusul di fase berikutnya.

## Peran
| Peran | Hak |
|---|---|
| `super_admin` | Semua data; kelola akun dan peran |
| `admin` | Menambah/mengubah data hanya di cabangnya (`profile.branch_root_id`) |
| `member` | Hanya melihat; data privat orang yang masih hidup (tanggal lahir lengkap, kota, kontak) disembunyikan |

## Menjalankan secara lokal
```bash
npm install
cp .env.example .env.local   # isi URL dan anon key dari Supabase > Project Settings > API
npm run dev
```
Hanya **anon key** yang dipakai aplikasi. Jangan pernah menaruh `service_role` key di repo.

## Menyiapkan Supabase (sekali saja)
1. **Authentication > Sign In / Providers:** matikan pendaftaran publik (*Allow new users to sign up*).
2. **Authentication > URL Configuration:** isi *Site URL* (`http://localhost:3000` saat pengembangan, domain produksi setelah deploy).
3. **Authentication > Email Templates > Magic Link:** login memakai **kode**, bukan tautan, jadi ganti isi templat dengan kode `{{ .Token }}`:
   - Subject: `Kode masuk Silsilah Keluarga`
   - Body:
     ```html
     <h2>Kode masuk Anda</h2>
     <p>Masukkan kode ini di halaman login:</p>
     <p style="font-size:28px;letter-spacing:6px"><b>{{ .Token }}</b></p>
     <p>Kode berlaku 1 jam. Abaikan email ini jika Anda tidak memintanya.</p>
     ```
   Kode tidak terikat browser, jadi aman dibuka dari aplikasi email mana pun.
4. **SQL Editor:** jalankan berurutan `supabase/migrations/0001_schema.sql`, lalu `0002_security.sql`.
5. **Authentication > Users > Add user:** buat akun Anda sendiri.
6. **SQL Editor:** jalankan `supabase/seed/bootstrap_super_admin.sql` setelah mengganti emailnya.

## Menguji RLS (lokal, tanpa Supabase)
Butuh Postgres 15+ dan `psql`:
```bash
PGHOST=... PGPORT=... PGUSER=... supabase/tests/run_rls_tests.sh
```
Skrip membuat database uji berisi keluarga fiktif dan memeriksa siapa boleh melihat/mengubah apa.
Jalankan ulang setiap kali migrasi atau kebijakan RLS berubah.

## Struktur
- `src/proxy.ts`, `src/lib/supabase/` — penyegaran sesi dan klien Supabase (di Next.js 16, `middleware` bernama `proxy`).
- `src/app/login`, `src/app/auth/*` — login dengan kode email, callback (cadangan), keluar.
- `supabase/migrations/` — skema, RLS, dan fungsi `add_child` / `add_spouse`.
- `supabase/tests/` — pengujian RLS.
