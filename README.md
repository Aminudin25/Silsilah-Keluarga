# Silsilah Keluarga Besar

Website silsilah keluarga yang privat (hanya untuk anggota yang diundang).
Next.js (App Router) + TypeScript + Tailwind, dengan Supabase (Postgres, Auth, Storage).

Status: daftar orang, profil, pohon visual, foto profil, dan kelola anggota sudah jalan; siap dirilis (lihat **Deploy ke Vercel**).
Galeri foto bersama dan cerita keluarga (sisa Fase 3) menyusul. Rincian: `status-implementasi.md`.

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
Aplikasi memakai **anon key** untuk semua halaman. `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server oleh halaman **Kelola anggota**
(membuat/menghapus akun dan melihat email), setelah memastikan pemanggilnya super admin. Kunci ini rahasia:
isi di `.env.local` dan di Vercel saja, jangan pernah di repo.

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
4. **SQL Editor:** jalankan berurutan `supabase/migrations/0001_schema.sql`, `0002_security.sql`, `0003_photos.sql` (bucket foto privat + aturan aksesnya), `0004_add_parent.sql` (menyambungkan anak ke orang tua keduanya), `0005_account_delete.sql` (akun bisa dihapus tanpa menghapus data silsilahnya), lalu `0006_birth_order.sql` (urutan anak, "anak ke-").
5. **Authentication > Users > Add user:** buat akun Anda sendiri.
6. **SQL Editor:** jalankan `supabase/seed/bootstrap_super_admin.sql` setelah mengganti emailnya.

## Menguji RLS (lokal, tanpa Supabase)
Butuh Postgres 15+ dan `psql`:
```bash
PGHOST=... PGPORT=... PGUSER=... supabase/tests/run_rls_tests.sh
```
Skrip membuat database uji berisi keluarga fiktif dan memeriksa siapa boleh melihat/mengubah apa.
Jalankan ulang setiap kali migrasi atau kebijakan RLS berubah.

## Mengisi data
1. Login sebagai super admin, buka **Daftar orang**, lalu **Tambah orang pertama** (Mbah).
2. Buka profil Mbah, lalu **Tambah pasangan** dan **Tambah anak** (pilih ibu/bapak satunya di kolom *Orang tua satunya*).
3. Masuk ke profil tiap anak untuk menambah cucu, dan seterusnya. Isian *Anak ke-* otomatis terisi urutan berikutnya; urutan anak yang sudah ada bisa dibetulkan lewat **Atur urutan anak** di profil orang tuanya.
4. Tandai **Data sudah dipastikan benar** setelah dicek ke keluarga; yang belum dicek tampil dengan label *belum dicek*.
5. Hanya super admin yang bisa menghapus orang. Admin cabang bisa menambah dan mengubah di cabangnya saja.

## Kelola anggota (`/anggota`, khusus super admin)
Buka dari kartu **Kelola anggota** di beranda.
- **Tambah anggota:** isi email, peran, dan (opsional) orangnya di silsilah. Tidak ada email yang dikirim;
  beritahu orangnya untuk membuka situs dan masuk dengan emailnya (kode masuk dikirim saat itu).
- **Admin cabang:** pilih peran *Admin cabang* dan *akar cabang* (orang paling atas di cabangnya).
  Admin bisa menambah/mengubah keturunan akar itu beserta pasangan mereka.
- **Ubah akses / hapus akun:** klik akunnya. Super admin tidak bisa menurunkan peran atau menghapus akunnya sendiri.
- **Cadangan data:** tombol *Unduh cadangan* memberi berkas JSON berisi semua tabel (tanpa berkas foto).
  Berkas ini berisi data pribadi, simpan di tempat aman.

Tanpa `SUPABASE_SERVICE_ROLE_KEY`, halaman ini hanya bisa mengubah akses akun yang sudah ada. Cara manual lewat SQL Editor tetap bisa:
```sql
insert into profile (user_id, role, branch_root_id)
select id, 'admin', '<id orang akar cabangnya>' from auth.users where email = 'email@admin.com';
```

## Deploy ke Vercel
1. **Import proyek:** di [vercel.com/new](https://vercel.com/new), pilih repo GitHub `Silsilah-Keluarga`. Framework terdeteksi otomatis (Next.js); pengaturan build biarkan bawaan.
2. **Environment Variables** (Production, dan Preview bila dipakai):
   - `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`: sama dengan `.env.local`.
   - `SUPABASE_SERVICE_ROLE_KEY`: dari Supabase > Project Settings > API > `service_role`. Rahasia.
3. **Deploy**, lalu catat alamatnya (misalnya `https://silsilah-keluarga.vercel.app`).
4. **Supabase > Authentication > URL Configuration:**
   - *Site URL*: alamat produksi tadi.
   - *Redirect URLs*: tambahkan `https://<alamat-produksi>/auth/callback` (dan tetap simpan `http://localhost:3000/auth/callback` untuk pengembangan).
5. **Pastikan migrasi `0001`–`0006` sudah dijalankan** di SQL Editor (lihat *Menyiapkan Supabase*).
6. **Uji:** buka alamat produksi di HP, masuk dengan kode email, buka pohon, unggah satu foto, lalu daftarkan satu anggota uji dari **Kelola anggota** dan coba masuk dengan akun itu.

Setiap `git push` ke `main` akan dideploy ulang otomatis oleh Vercel. Situs diberi `noindex` dan `robots.txt` yang melarang semua mesin pencari.

**Cadangan rutin:** unduh cadangan JSON dari Kelola anggota secara berkala (misalnya tiap bulan, atau setelah mengisi banyak data).
Backup otomatis Supabase bergantung pada paketnya (cek di Database > Backups); berkas JSON ini cadangan yang selalu Anda pegang sendiri.

## Pohon silsilah (`/pohon`)
Tampilan **fokus ke satu orang**: leluhur di atas, keturunan di bawah, pasangan di samping, saudara sebaris.
Ketuk kartu untuk memindahkan fokus, atau pilih nama di kolom *Fokus ke*. Tombol *Profil* di kartu membuka halaman profil.
Jumlah generasi di atas/bawah bisa diatur; geser dan cubit untuk zoom. Memakai library `family-chart` (d3).
Garis pasangan berlabel *cerai* bila statusnya cerai. Kartu bertanda **?** berarti data belum dipastikan benar.

## Pengujian
- `npm test` — logika relasi, validasi form, dan adaptor data pohon (tanpa database).
- `supabase/tests/run_rls_tests.sh` — aturan akses dan alur penulisan di Postgres lokal (lihat bawah).

## Struktur
- `src/proxy.ts`, `src/lib/supabase/` — penyegaran sesi dan klien Supabase (di Next.js 16, `middleware` bernama `proxy`).
- `src/app/login`, `src/app/auth/*` — login dengan kode email, callback (cadangan), keluar.
- `src/lib/` — logika murni (`family.ts`, `person-form.ts`, `tree-data.ts`) dan pemuat data (`data.ts`).
- `src/components/family-tree.tsx` — komponen pohon (klien); `src/app/(app)/pohon/` — halamannya.
- `src/app/(app)/orang/` — daftar, profil, dan Server Actions.
- `src/app/(app)/anggota/`, `src/lib/members.ts`, `src/lib/supabase/admin.ts` — kelola anggota (service_role, hanya di server).
- `src/app/ekspor/route.ts` — unduh cadangan JSON (super admin).
- `supabase/migrations/` — skema, RLS, fungsi `add_child` / `add_spouse`, dan bucket foto.
- `src/components/photo-form.tsx`, `src/lib/photos.ts` — unggah foto profil (dipotong persegi dan dikecilkan di browser).
- `supabase/tests/` — pengujian RLS.
