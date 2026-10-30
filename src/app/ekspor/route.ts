import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/data";

// Tabel yang dicadangkan, diurutkan menurut kunci utamanya agar halaman stabil.
const TABLES: [name: string, keys: string[]][] = [
  ["person", ["id"]],
  ["person_private", ["person_id"]],
  ["parent_child", ["child_id", "parent_id"]],
  ["marriage", ["id"]],
  ["media", ["id"]],
  ["media_person", ["media_id", "person_id"]],
  ["story", ["id"]],
  ["story_person", ["story_id", "person_id"]],
  ["profile", ["user_id"]],
];

/**
 * Cadangan seluruh isi silsilah sebagai JSON. Hanya super admin; dibaca
 * dengan sesi pengguna sendiri (RLS), jadi tidak butuh service_role.
 * Berkas foto tidak ikut, hanya path-nya.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profile").select("role").eq("user_id", user.id).maybeSingle()
    : { data: null };
  if (profile?.role !== "super_admin") {
    return NextResponse.json({ error: "Hanya super admin." }, { status: 403 });
  }

  const data: Record<string, unknown[]> = {};
  for (const [name, keys] of TABLES) {
    data[name] = await fetchAll((from, to) => {
      let q = supabase.from(name).select("*");
      for (const k of keys) q = q.order(k);
      return q.range(from, to);
    }, name);
  }

  const now = new Date();
  const stamp = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }); // YYYY-MM-DD
  const body = JSON.stringify(
    { app: "silsilah-keluarga", version: 1, exported_at: now.toISOString(), tables: data },
    null,
    2,
  );
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="silsilah-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
