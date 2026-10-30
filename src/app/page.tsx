import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Admin cabang",
  member: "Anggota",
};

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Silsilah Keluarga Besar</h1>
      <Suspense fallback={<p className="opacity-60">Memuat…</p>}>
        <SessionInfo />
      </Suspense>
    </main>
  );
}

// Membaca sesi, jadi harus dibungkus Suspense agar shell halaman tetap bisa
// di-prerender. Pemeriksaan kedaluwarsa sesi memakai Date.now(), maka
// connection() memastikan semuanya berjalan saat ada request.
async function SessionInfo() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("profile")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle()
    : { data: null };

  return (
    <>
      <p className="text-sm opacity-70">Masuk sebagai {user?.email}</p>

      {profile ? (
        <p>
          Peran Anda: <strong>{ROLE_LABEL[profile.role] ?? profile.role}</strong>
        </p>
      ) : (
        <p className="text-amber-700">
          Akun Anda belum terdaftar di silsilah. Hubungi admin keluarga.
        </p>
      )}

      <p className="opacity-70">
        Pohon silsilah dan profil akan hadir di tahap berikutnya.
      </p>

      <form action="/auth/signout" method="post">
        <button className="rounded-lg border border-black/20 px-3 py-2 text-sm dark:border-white/25">
          Keluar
        </button>
      </form>
    </>
  );
}
