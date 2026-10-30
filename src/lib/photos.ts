/** Aturan foto profil; dipakai di browser (kompres) dan server (validasi). */
export const PHOTO_BUCKET = "photos";

/** Sisi foto setelah dipotong persegi dan dikecilkan di browser. */
export const PHOTO_SIZE = 640;

/** Harus sama dengan file_size_limit bucket di 0003_photos.sql. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

const EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export function photoExt(type: string): string | null {
  return EXT[type] ?? null;
}

/** Nama berkas: folder pertama = id orang (dipakai kebijakan RLS storage). */
export function photoPath(personId: string, type: string, rand: string): string {
  return `${personId}/${rand}.${photoExt(type) ?? "bin"}`;
}
