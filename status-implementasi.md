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

## Migrasi Supabase
Jalankan berurutan di SQL Editor: `0001_schema.sql`, `0002_security.sql`, `0003_photos.sql`, `0004_add_parent.sql`, `0005_account_delete.sql`. Fitur foto butuh `0003`; tombol "Jadikan anak bersama" butuh `0004`; hapus akun dari `/anggota` butuh `0005` (sebelumnya akun yang pernah menambah orang tidak bisa dihapus karena `created_by`).

## Pengujian
- `npm test`: 48 tes logika (relasi, generasi, anak bersama, sebutan Alm./Almh., validasi form orang dan anggota, adaptor pohon dan kartu berfoto, fokus bawaan).
- `supabase/tests/run_rls_tests.sh`: 46 tes RLS, alur Server Actions, `add_parent`, hapus akun, dan akses foto di Postgres lokal (bisa dijalankan di Windows lewat Git Bash dengan Postgres dari scoop).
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
1. **Fase 4 — rilis (sisa langkah oleh user)**, ikuti README bagian *Deploy ke Vercel*:
   - Jalankan `0005_account_delete.sql` di Supabase; isi `SUPABASE_SERVICE_ROLE_KEY` di `.env.local` dan coba `/anggota` secara lokal.
   - Import repo di Vercel, isi 3 environment variable, deploy.
   - Supabase: *Site URL* dan *Redirect URLs* ke alamat produksi.
   - Uji di HP: masuk, pohon, unggah foto, daftarkan satu anggota uji dan masuk dengannya, unduh cadangan.
   - Belum diputuskan: domain sendiri atau cukup `.vercel.app`.
2. **Fase 3 (sisa) — galeri foto dan cerita keluarga:** halaman galeri dan cerita, tag orang, tampil juga di profil orang yang ditandai. Tabel `media`/`story` sudah ada; kebijakan RLS-nya masih sementara (hanya super admin yang menulis).
   - Perlu diputuskan user: apakah anggota biasa boleh mengunggah foto dan menulis cerita, dan apakah perlu persetujuan admin dulu.
3. **Tambahan bila sempat:**
   - Cetak/unduh pohon sebagai gambar atau PDF (untuk acara keluarga).
   - Penghematan kuota foto (masalah di atas).
