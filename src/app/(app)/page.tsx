import Link from "next/link";
import { Suspense } from "react";
import { getViewer } from "@/lib/data";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Admin cabang",
  member: "Anggota",
};

export default function Home() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Silsilah Keluarga Besar</h1>
      <Suspense fallback={<p className="opacity-60">Memuat…</p>}>
        <SessionInfo />
      </Suspense>
    </main>
  );
}

// Membaca sesi, jadi harus dibungkus Suspense agar shell halaman tetap bisa
// di-prerender.
async function SessionInfo() {
  const viewer = await getViewer();

  return (
    <>
      <p className="text-sm opacity-70">Masuk sebagai {viewer?.email}</p>

      {viewer?.role ? (
        <p>
          Peran Anda: <strong>{ROLE_LABEL[viewer.role] ?? viewer.role}</strong>
        </p>
      ) : (
        <p className="text-amber-700">
          Akun Anda belum terdaftar di silsilah. Hubungi admin keluarga.
        </p>
      )}

      {viewer?.role && (
        <div className="flex flex-wrap gap-3">
          <Link
            href="/pohon"
            className="rounded-lg bg-emerald-700 px-4 py-2.5 font-medium text-white"
          >
            Lihat pohon silsilah
          </Link>
          <Link
            href="/orang"
            className="rounded-lg border border-black/20 px-4 py-2.5 font-medium dark:border-white/25"
          >
            Daftar orang
          </Link>
        </div>
      )}
    </>
  );
}
