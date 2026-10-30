# Status Implementasi (per 30 Okt 2026)

Repo: github.com/Aminudin25/Silsilah-Keluarga (branch `main`). Rencana dan keputusan: `claude/kebutuhan-dan-rencana.md`. Skema: `claude/skema-database.md`. Cara menjalankan dan menyiapkan Supabase: `README.md` di repo.

## Selesai
- **Fase 0 — fondasi:** Next.js 16 + TypeScript + Tailwind, login dengan kode email (bukan tautan), skema Supabase, RLS, fungsi `add_child` / `add_spouse`, super admin.
- **Fase 1 — input data:** `/orang` (daftar + pencarian), `/orang/baru` (khusus super admin), `/orang/[id]` (profil, tambah anak/pasangan, ubah, hapus).
- **Fase 2 — pohon:** `/pohon` dengan library `family-chart`; fokus ke satu orang, generasi atas/bawah bisa diatur, tema terang/gelap.
- **Desain "Arsip Hijau":** semua halaman mengikuti desain kanvas (hijau tua + kunyit, Plus Jakarta Sans); label generasi di daftar, profil, dan panel samping pohon.
- **Kartu pohon bulat:** lingkaran foto/inisial, nama di atas, tahun di bawah; sebutan "Alm."/"Almh." otomatis untuk yang sudah wafat.
- **Foto profil (awal Fase 3):** unggah/ganti/hapus foto di profil (admin cabangnya), tampil di pohon, daftar, profil, dan beranda. Bucket `photos` privat; tautan bertanda tangan 1 jam. Form foto hanya menampilkan pesan dari aksi terakhir (unggah atau hapus).
- **Anak bersama:** form tambah anak otomatis memilih pasangan sebagai orang tua satunya; profil menampilkan anak yang baru tersambung ke salah satu pasangan dengan tombol "Jadikan anak bersama" (fungsi `add_parent`).
- **Fase 4 — persiapan rilis (kode):**
  - `/anggota` (super admin): daftarkan email sebagai anggota tanpa mengirim email, atur peran / akar cabang / orang terhubung, hapus akun. Daftar email dan pembuatan/penghapusan akun memakai `SUPABASE_SERVICE_ROLE_KEY` (hanya di server, dicek tidak ikut ke bundle browser); ubah akses lewat RLS biasa. Super admin tidak bisa menurunkan peran atau menghapus akunnya sendiri.
  - `/ekspor`: unduh cadangan JSON semua tabel (super admin; tanpa berkas foto).
  - Situs tidak diindeks: metadata `noindex` + `robots.txt` (dibuka di proxy).
  - Panduan **Deploy ke Vercel** di README.
- **Urutan anak ("anak ke-"):** kolom `person.birth_order` (1–30, boleh kosong). Anak di profil dan di pohon diurutkan: anak ke- → tahun lahir → urutan pendaftaran (`created_at`) → nama. Sebelumnya pohon mengikuti id acak dari database, jadi urutannya tampak teracak. Form tambah anak otomatis mengisi nomor berikutnya; panel **Atur urutan anak** di profil orang tua untuk membetulkan anak yang sudah ada.

## Migrasi Supabase
Jalankan berurutan di SQL Editor: `0001_schema.sql`, `0002_security.sql`, `0003_photos.sql`, `0004_add_parent.sql`, `0005_account_delete.sql`, `0006_birth_order.sql`. Fitur foto butuh `0003`; tombol "Jadikan anak bersama" butuh `0004`; hapus akun dari `/anggota` butuh `0005` (sebelumnya akun yang pernah menambah orang tidak bisa dihapus karena `created_by`).
**`0006` wajib dijalankan SEBELUM kode urutan anak dideploy**: aplikasi membaca kolom `birth_order`, jadi tanpa kolom itu semua halaman gagal memuat data.

## Pengujian
- `npm test`: 51 tes logika (relasi, generasi, anak bersama, urutan anak, sebutan Alm./Almh., validasi form orang dan anggota, adaptor pohon dan kartu berfoto, fokus bawaan).
- `supabase/tests/run_rls_tests.sh`: 49 tes RLS, alur Server Actions, `add_parent`, urutan anak, hapus akun, dan akses foto di Postgres lokal (bisa dijalankan di Windows lewat Git Bash dengan Postgres dari scoop).
- Render pohon diuji di Chromium (HP dan laptop, terang dan gelap). Halaman yang butuh login diuji langsung oleh user terhadap Supabase sungguhan.

## Hal yang perlu diingat
- Next.js 16: `middleware` bernama `proxy` (`src/proxy.ts`); Cache Components aktif, jadi pembacaan sesi harus di dalam `<Suspense>` dan didahului `connection()` (lihat `src/lib/data.ts`).
- Email: SMTP Gmail (App Password) dipasang di Supabase karena templat email hanya bisa diubah dengan SMTP sendiri, dan batas email bawaan sangat kecil.
- Setelah `git pull`, jalankan `npm install`.
- Hapus data dummy dengan `delete from person;` — **jangan** `truncate person cascade` (ikut mengosongkan tabel `profile`, super admin hilang).
- Mendaftarkan anggota dan admin cabang lewat `/anggota` (butuh `SUPABASE_SERVICE_ROLE_KEY`); cara SQL di README tetap bisa sebagai cadangan.
- Penghapusan orang bersifat permanen dan hanya untuk super admin.

## Masalah yang diketahui
- **Foto selalu diunduh ulang** (`src/lib/data.ts`): tautan bertanda tangan dibuat baru tiap request, jadi browser tidak bisa menyimpan foto di cache. Belum masalah sekarang; perlu diatasi bila foto sudah ratusan.

## Berikutnya (urut prioritas)
1. **Fase 4 — rilis.** Sudah dideploy (30 Okt 2026) di **https://silsilah-keluarga-atmodimedjo.vercel.app** dari branch `main`.
   Dicek dari luar: halaman terlindung mengarah ke `/login`, `robots.txt` dan `noindex` aktif, env Supabase terpasang, `service_role` tidak ada di kode browser. Sisa yang hanya bisa dicek user:
   - Supabase *Site URL* dan *Redirect URLs* sudah memakai alamat produksi.
   - Migrasi `0004` dan `0005` sudah dijalankan; `SUPABASE_SERVICE_ROLE_KEY` terisi di Vercel (tanpanya `/anggota` menampilkan peringatan).
   - Uji di HP: masuk, pohon, unggah foto, daftarkan satu anggota uji dan masuk dengannya, unduh cadangan.
   - Domain: sementara `.vercel.app`; domain sendiri bisa ditambahkan nanti tanpa mengubah kode.
2. **Fase 3 (sisa) — galeri foto dan cerita keluarga:** halaman galeri dan cerita, tag orang, tampil juga di profil orang yang ditandai. Tabel `media`/`story` sudah ada; kebijakan RLS-nya masih sementara (hanya super admin yang menulis).
   - Perlu diputuskan user: apakah anggota biasa boleh mengunggah foto dan menulis cerita, dan apakah perlu persetujuan admin dulu.
3. **Tambahan bila sempat:**
   - Cetak/unduh pohon sebagai gambar atau PDF (untuk acara keluarga).
   - Penghematan kuota foto (masalah di atas).
