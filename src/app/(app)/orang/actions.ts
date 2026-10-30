"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parsePersonForm, type ParsedPerson } from "@/lib/person-form";
import { UUID_RE } from "@/lib/family";
import type { ActionState } from "@/lib/action-state";
import type { Role } from "@/lib/types";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Actor = { supabase: Supabase; role: Role };

/**
 * Setiap Server Action bisa dipanggil langsung lewat POST, jadi hak akses
 * diperiksa di sini. RLS dan fungsi database tetap menjadi pagar terakhir.
 */
async function getActor(): Promise<Actor | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profile")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  const role = profile?.role as Role | undefined;
  if (role !== "super_admin" && role !== "admin") return null;
  return { supabase, role };
}

const DENIED: ActionState = { error: "Anda tidak berhak melakukan ini." };

function explain(err: { code?: string; message: string }): string {
  if (err.code === "42501") {
    return "Ditolak: orang ini berada di luar cabang yang Anda kelola.";
  }
  if (err.code === "23505") return "Data itu sudah tercatat.";
  return `Gagal menyimpan: ${err.message}`;
}

async function savePrivate(
  supabase: Supabase,
  personId: string,
  parsed: Extract<ParsedPerson, { ok: true }>,
): Promise<string | null> {
  const row = { ...parsed.priv };
  const { error } = parsed.hasPrivate
    ? await supabase
        .from("person_private")
        .upsert({ person_id: personId, ...row }, { onConflict: "person_id" })
    : // kosong: hapus isian lama bila ada baris, jangan membuat baris kosong
      await supabase.from("person_private").update(row).eq("person_id", personId);
  return error ? explain(error) : null;
}

/** Lengkapi kolom yang tidak dibawa fungsi add_child/add_spouse. */
async function saveExtras(
  supabase: Supabase,
  personId: string,
  parsed: Extract<ParsedPerson, { ok: true }>,
): Promise<string | null> {
  const { death_date, death_precision, bio, verified } = parsed.person;
  const { data, error } = await supabase
    .from("person")
    .update({ death_date, death_precision, bio, verified })
    .eq("id", personId)
    .select("id");
  if (error) return explain(error);
  if (!data?.length) return "Orang baru tersimpan, tetapi detail tambahan ditolak.";
  return savePrivate(supabase, personId, parsed);
}

function done(paths: string[], ok: string): ActionState {
  for (const p of paths) revalidatePath(p);
  return { ok };
}

/** Orang pertama / orang tanpa relasi: hanya super admin. */
export async function createPersonAction(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || actor.role !== "super_admin") return DENIED;

  const parsed = parsePersonForm(fd);
  if (!parsed.ok) return { error: parsed.error };

  const {
    data: { user },
  } = await actor.supabase.auth.getUser();
  const { data, error } = await actor.supabase
    .from("person")
    .insert({ ...parsed.person, created_by: user?.id })
    .select("id")
    .single();
  if (error || !data) return { error: explain(error ?? { message: "tidak ada data" }) };

  const privErr = await savePrivate(actor.supabase, data.id, parsed);
  revalidatePath("/orang");
  if (privErr) return { error: `Tersimpan, tetapi data privat gagal: ${privErr}` };
  redirect(`/orang/${data.id}`);
}

export async function addChildAction(
  parentId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || !UUID_RE.test(parentId)) return DENIED;

  const parsed = parsePersonForm(fd);
  if (!parsed.ok) return { error: parsed.error };

  const otherRaw = fd.get("other_parent");
  const otherParent =
    typeof otherRaw === "string" && UUID_RE.test(otherRaw) ? otherRaw : null;

  const { data: newId, error } = await actor.supabase.rpc("add_child", {
    p_parent: parentId,
    p_full_name: parsed.person.full_name,
    p_nickname: parsed.person.nickname,
    p_gender: parsed.person.gender,
    p_birth_year: parsed.person.birth_year,
    p_is_living: parsed.person.is_living,
    p_other_parent: otherParent,
  });
  if (error || typeof newId !== "string") {
    return { error: explain(error ?? { message: "tidak ada hasil" }) };
  }

  const extraErr = await saveExtras(actor.supabase, newId, parsed);
  revalidatePath(`/orang/${parentId}`);
  revalidatePath("/orang");
  if (extraErr) return { error: extraErr };
  return { ok: `${parsed.person.full_name} ditambahkan sebagai anak.` };
}

export async function addSpouseAction(
  personId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || !UUID_RE.test(personId)) return DENIED;

  const parsed = parsePersonForm(fd);
  if (!parsed.ok) return { error: parsed.error };

  const startRaw = fd.get("start_year");
  const startYear =
    typeof startRaw === "string" && /^\d{4}$/.test(startRaw.trim())
      ? Number(startRaw.trim())
      : null;
  const statusRaw = fd.get("status");
  const status =
    statusRaw === "divorced" || statusRaw === "widowed" ? statusRaw : "married";

  const { data: newId, error } = await actor.supabase.rpc("add_spouse", {
    p_person: personId,
    p_full_name: parsed.person.full_name,
    p_nickname: parsed.person.nickname,
    p_gender: parsed.person.gender,
    p_birth_year: parsed.person.birth_year,
    p_is_living: parsed.person.is_living,
    p_start_year: startYear,
  });
  if (error || typeof newId !== "string") {
    return { error: explain(error ?? { message: "tidak ada hasil" }) };
  }

  if (status !== "married") {
    const { error: mErr } = await actor.supabase
      .from("marriage")
      .update({ status })
      .eq("person_a", personId)
      .eq("person_b", newId);
    if (mErr) return { error: `Pasangan tersimpan, status gagal diubah: ${explain(mErr)}` };
  }

  const extraErr = await saveExtras(actor.supabase, newId, parsed);
  revalidatePath(`/orang/${personId}`);
  revalidatePath("/orang");
  if (extraErr) return { error: extraErr };
  return { ok: `${parsed.person.full_name} ditambahkan sebagai pasangan.` };
}

export async function updatePersonAction(
  personId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || !UUID_RE.test(personId)) return DENIED;

  const parsed = parsePersonForm(fd);
  if (!parsed.ok) return { error: parsed.error };

  const { data, error } = await actor.supabase
    .from("person")
    .update(parsed.person)
    .eq("id", personId)
    .select("id");
  if (error) return { error: explain(error) };
  if (!data?.length) {
    return { error: "Tidak ditemukan, atau di luar cabang yang Anda kelola." };
  }

  const privErr = await savePrivate(actor.supabase, personId, parsed);
  if (privErr) return { error: privErr };
  return done([`/orang/${personId}`, "/orang"], "Perubahan disimpan.");
}

/** Hanya super admin. Anak dari orang ini tidak ikut terhapus, hanya putus tautan. */
export async function deletePersonAction(
  personId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || actor.role !== "super_admin" || !UUID_RE.test(personId)) return DENIED;
  if (fd.get("confirm") !== "on") {
    return { error: "Centang kotak konfirmasi dulu untuk menghapus." };
  }

  const { data, error } = await actor.supabase
    .from("person")
    .delete()
    .eq("id", personId)
    .select("id");
  if (error) return { error: explain(error) };
  if (!data?.length) return { error: "Orang tidak ditemukan." };

  revalidatePath("/orang");
  redirect("/orang");
}
