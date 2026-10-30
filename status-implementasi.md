# Status Implementasi (per 30 Okt 2026)

Repo: github.com/Aminudin25/Silsilah-Keluarga (branch `main`). Rencana dan keputusan: `claude/kebutuhan-dan-rencana.md`. Skema: `claude/skema-database.md`. Cara menjalankan dan menyiapkan Supabase: `README.md` di repo.

## Selesai
- **Fase 0 — fondasi:** Next.js 16 + TypeScript + Tailwind, login dengan kode email (bukan tautan), skema Supabase, RLS, fungsi `add_child` / `add_spouse`, super admin.
- **Fase 1 — input data:** `/orang` (daftar + pencarian), `/orang/baru` (khusus super admin), `/orang/[id]` (profil, tambah anak/pasangan, ubah, hapus).
- **Fase 2 — pohon:** `/pohon` dengan library `family-chart`; fokus ke satu orang, generasi atas/bawah bisa diatur, tema terang/gelap.
- **Desain "Arsip Hijau":** semua halaman mengikuti desain kanvas (hijau tua + kunyit, Plus Jakarta Sans); label generasi di daftar, profil, dan pohon; panel ringkas orang fokus di samping pohon.
- **Foto profil (awal Fase 3):** unggah/ganti/hapus foto di profil (admin cabangnya), tampil di pohon, daftar, profil, dan beranda. Bucket `photos` privat; tautan bertanda tangan 1 jam. Perlu menjalankan `0003_photos.sql` di Supabase.
- **Anak bersama:** form tambah anak otomatis memilih pasangan sebagai orang tua satunya; profil menampilkan anak yang baru tersambung ke salah satu pasangan dengan tombol "Jadikan anak bersama" (fungsi `add_parent`, `0004_add_parent.sql`).

## Pengujian
- `npm test`: 41 tes logika (relasi, generasi, anak bersama, validasi form, adaptor pohon dan kartu berfoto, fokus bawaan).
- `supabase/tests/run_rls_tests.sh`: 45 tes RLS, alur Server Actions, `add_parent`, dan akses foto di Postgres lokal (bisa dijalankan di Windows lewat Git Bash dengan Postgres dari scoop).
- Render pohon diuji di Chromium (HP dan laptop, terang dan gelap). Belum diuji terhadap Supabase sungguhan dari sandbox Claude; diuji langsung oleh user.

## Hal yang perlu diingat
- Next.js 16: `middleware` bernama `proxy` (`src/proxy.ts`); Cache Components aktif, jadi pembacaan sesi harus di dalam `<Suspense>` dan didahului `connection()` (lihat `src/lib/data.ts`).
- Email: SMTP Gmail (App Password) dipasang di Supabase karena templat email hanya bisa diubah dengan SMTP sendiri, dan batas email bawaan sangat kecil.
- Setelah `git pull`, jalankan `npm install` (ada dependensi baru `family-chart`).
- Hapus data dummy dengan `delete from person;` — **jangan** `truncate person cascade` (ikut mengosongkan tabel `profile`, super admin hilang).
- Menjadikan admin cabang masih lewat SQL (contoh di README); belum ada form di aplikasi.
- Penghapusan orang bersifat permanen dan hanya untuk super admin.

## Berikutnya
- **Fase 3 (sisa):** galeri foto bersama dan cerita keluarga (butuh Supabase Storage, bucket privat, tag orang).
- **Fase 4:** rilis (deploy Vercel, tambah URL produksi di Supabase Redirect URLs dan Site URL, cadangan data, uji di HP).
- Kemungkinan tambahan: form kelola admin cabang, ekspor/cadangan JSON, cetak/unduh pohon.
