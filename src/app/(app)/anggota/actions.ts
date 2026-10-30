"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_KEY_MISSING, createAdminClient } from "@/lib/supabase/admin";
import { UUID_RE } from "@/lib/family";
import { parseAccess, parseNewMember, selfChangeError, type MemberAccess } from "@/lib/members";
import type { ActionState } from "@/lib/action-state";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const DENIED: ActionState = { error: "Hanya super admin yang bisa mengelola anggota." };

/**
 * Setiap action bisa dipanggil langsung lewat POST: periksa super admin dulu,
 * sebelum menyentuh klien service_role.
 */
async function requireSuper(): Promise<{ supabase: Supabase; userId: string } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profile")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  return data?.role === "super_admin" ? { supabase, userId: user.id } : null;
}

/** Tabel profile bisa ditulis super admin lewat RLS biasa (tanpa service_role). */
async function saveAccess(supabase: Supabase, userId: string, access: MemberAccess) {
  const { error } = await supabase
    .from("profile")
    .upsert({ user_id: userId, ...access }, { onConflict: "user_id" });
  return error ? `Gagal menyimpan akses: ${error.message}` : null;
}

function done(ok: string): ActionState {
  revalidatePath("/anggota");
  return { ok };
}

/**
 * Daftarkan email sebagai anggota. Akun dibuat tanpa mengirim email; orangnya
 * cukup membuka situs dan masuk dengan kode yang dikirim ke emailnya.
 */
export async function addMemberAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireSuper();
  if (!actor) return DENIED;
  const admin = createAdminClient();
  if (!admin) return { error: ADMIN_KEY_MISSING };

  const parsed = parseNewMember(fd);
  if (!parsed.ok) return { error: parsed.error };
  const { email, ...access } = parsed.value;

  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error || !data.user) {
    return {
      error:
        error?.code === "email_exists"
          ? "Email ini sudah terdaftar. Atur aksesnya dari daftar akun di bawah."
          : `Gagal membuat akun: ${error?.message ?? "tidak ada data"}`,
    };
  }

  const saveErr = await saveAccess(actor.supabase, data.user.id, access);
  if (saveErr) {
    // Jangan tinggalkan akun tanpa akses yang tidak disengaja.
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: saveErr };
  }
  return done(`${email} terdaftar. Beritahu dia untuk masuk di situs ini dengan emailnya.`);
}

export async function updateMemberAction(
  userId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await requireSuper();
  if (!actor || !UUID_RE.test(userId)) return DENIED;

  const parsed = parseAccess(fd);
  if (!parsed.ok) return { error: parsed.error };
  const selfErr = selfChangeError(actor.userId, userId, { role: parsed.value.role });
  if (selfErr) return { error: selfErr };

  const saveErr = await saveAccess(actor.supabase, userId, parsed.value);
  if (saveErr) return { error: saveErr };
  revalidatePath(`/anggota/${userId}`);
  return done("Akses disimpan.");
}

/** Hapus akun sepenuhnya (baris profile ikut terhapus). Data silsilah tetap. */
export async function deleteMemberAction(
  userId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await requireSuper();
  if (!actor || !UUID_RE.test(userId)) return DENIED;
  const selfErr = selfChangeError(actor.userId, userId, "delete");
  if (selfErr) return { error: selfErr };
  if (fd.get("confirm") !== "on") return { error: "Centang kotak konfirmasi dulu." };

  const admin = createAdminClient();
  if (!admin) return { error: ADMIN_KEY_MISSING };
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: `Gagal menghapus akun: ${error.message}` };
  revalidatePath("/anggota");
  redirect("/anggota");
}
