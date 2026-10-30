"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseBirthOrder, parsePersonForm, type ParsedPerson } from "@/lib/person-form";
import { UUID_RE } from "@/lib/family";
import type { ActionState } from "@/lib/action-state";
import type { Role } from "@/lib/types";
import { PHOTO_BUCKET, PHOTO_MAX_BYTES, photoExt, photoPath } from "@/lib/photos";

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
  // raise exception dari fungsi database kita: pesannya sudah untuk pengguna
  if (err.code === "P0001") return err.message;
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
  const { death_date, death_precision, bio, verified, birth_order } = parsed.person;
  const { data, error } = await supabase
    .from("person")
    .update({ death_date, death_precision, bio, verified, birth_order })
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
  if (otherParent) revalidatePath(`/orang/${otherParent}`);
  revalidatePath("/orang");
  revalidatePath("/pohon");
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

/**
 * Jadikan anak yang baru tercatat pada salah satu pasangan sebagai anak
 * bersama: tiap anak yang dicentang disambungkan ke orang tua yang belum.
 */
export async function linkSharedChildrenAction(
  personId: string,
  spouseId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || !UUID_RE.test(personId) || !UUID_RE.test(spouseId)) return DENIED;

  const childIds = [
    ...new Set(fd.getAll("child").filter((v): v is string => typeof v === "string" && UUID_RE.test(v))),
  ];
  if (childIds.length === 0) return { error: "Centang minimal satu anak." };

  // Baca ulang dari database: halaman bisa sudah basi.
  const { data: rows, error: readErr } = await actor.supabase
    .from("parent_child")
    .select("parent_id, child_id")
    .in("child_id", childIds);
  if (readErr) return { error: explain(readErr) };

  let linked = 0;
  for (const child of childIds) {
    const parents = (rows ?? []).filter((r) => r.child_id === child).map((r) => r.parent_id);
    const hasMe = parents.includes(personId);
    const hasSpouse = parents.includes(spouseId);
    if (hasMe === hasSpouse) continue; // sudah lengkap, atau bukan anak pasangan ini
    const { error } = await actor.supabase.rpc("add_parent", {
      p_child: child,
      p_parent: hasMe ? spouseId : personId,
    });
    if (error) {
      return {
        error: `${explain(error)}${linked ? ` (${linked} anak sudah tersambung sebelumnya.)` : ""}`,
      };
    }
    linked++;
  }

  if (linked === 0) return { error: "Anak yang dipilih sudah tersambung ke keduanya." };
  return done(
    [`/orang/${personId}`, `/orang/${spouseId}`, ...childIds.map((c) => `/orang/${c}`), "/orang", "/pohon", "/"],
    `${linked} anak kini tercatat sebagai anak bersama.`,
  );
}

/**
 * Atur "anak ke-" untuk semua anak seseorang sekaligus. Isian bernama
 * order:<id anak>; kosong = tidak diatur. Hanya anak orang ini yang diubah.
 */
export async function reorderChildrenAction(
  parentId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || !UUID_RE.test(parentId)) return DENIED;

  const wanted = new Map<string, number | null>();
  try {
    for (const [key, value] of fd.entries()) {
      if (!key.startsWith("order:")) continue;
      const child = key.slice("order:".length);
      if (UUID_RE.test(child)) wanted.set(child, parseBirthOrder(value));
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Isian tidak valid." };
  }
  if (wanted.size === 0) return { error: "Tidak ada anak untuk diurutkan." };

  const nums = [...wanted.values()].filter((n): n is number => n !== null);
  if (new Set(nums).size !== nums.length) {
    return { error: "Ada nomor urut yang dipakai dua kali." };
  }

  // Pastikan semuanya memang anak orang ini (data di halaman bisa basi).
  const { data: rows, error: readErr } = await actor.supabase
    .from("parent_child")
    .select("child_id")
    .eq("parent_id", parentId)
    .in("child_id", [...wanted.keys()]);
  if (readErr) return { error: explain(readErr) };
  const mine = new Set((rows ?? []).map((r) => r.child_id));

  let changed = 0;
  for (const [child, order] of wanted) {
    if (!mine.has(child)) continue;
    const { data, error } = await actor.supabase
      .from("person")
      .update({ birth_order: order })
      .eq("id", child)
      .select("id");
    if (error) return { error: explain(error) };
    if (!data?.length) return { error: "Sebagian anak berada di luar cabang yang Anda kelola." };
    changed++;
  }

  return done(
    [`/orang/${parentId}`, ...[...mine].map((c) => `/orang/${c}`), "/orang", "/pohon"],
    `Urutan ${changed} anak disimpan.`,
  );
}

/** Foto lama di storage; kosong bila tidak ada atau tidak terlihat. */
async function currentPhoto(supabase: Supabase, personId: string): Promise<string | null> {
  const { data } = await supabase
    .from("person")
    .select("photo_path")
    .eq("id", personId)
    .maybeSingle();
  return data?.photo_path ?? null;
}

/** Hapus berkas foto; kegagalan hanya dicatat (data orang sudah benar). */
async function removeObject(supabase: Supabase, path: string | null) {
  if (!path) return;
  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove([path]);
  if (error) console.error("Gagal menghapus foto lama:", error.message);
}

/**
 * Pasang atau ganti foto. Browser sudah memotong dan mengecilkannya; server
 * tetap memeriksa jenis dan ukuran. Kebijakan storage membatasi ke cabang.
 */
export async function uploadPhotoAction(
  personId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || !UUID_RE.test(personId)) return DENIED;

  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih foto dulu." };
  if (!photoExt(file.type)) return { error: "Foto harus berformat JPG, PNG, atau WebP." };
  if (file.size > PHOTO_MAX_BYTES) return { error: "Foto terlalu besar (maksimal 2 MB)." };

  const old = await currentPhoto(actor.supabase, personId);
  const path = photoPath(personId, file.type, crypto.randomUUID());
  const { error: upErr } = await actor.supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) {
    return {
      error: /row-level|unauthori[sz]ed|403/i.test(upErr.message)
        ? "Ditolak: orang ini berada di luar cabang yang Anda kelola."
        : `Gagal mengunggah foto: ${upErr.message}`,
    };
  }

  const { data, error } = await actor.supabase
    .from("person")
    .update({ photo_path: path })
    .eq("id", personId)
    .select("id");
  if (error || !data?.length) {
    await removeObject(actor.supabase, path);
    return { error: error ? explain(error) : "Tidak ditemukan, atau di luar cabang Anda." };
  }

  if (old && old !== path) await removeObject(actor.supabase, old);
  return done([`/orang/${personId}`, "/orang", "/pohon", "/"], "Foto tersimpan.");
}

export async function removePhotoAction(personId: string): Promise<ActionState> {
  const actor = await getActor();
  if (!actor || !UUID_RE.test(personId)) return DENIED;

  const old = await currentPhoto(actor.supabase, personId);
  const { data, error } = await actor.supabase
    .from("person")
    .update({ photo_path: null })
    .eq("id", personId)
    .select("id");
  if (error) return { error: explain(error) };
  if (!data?.length) return { error: "Tidak ditemukan, atau di luar cabang Anda." };

  await removeObject(actor.supabase, old);
  return done([`/orang/${personId}`, "/orang", "/pohon", "/"], "Foto dihapus.");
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

  const photo = await currentPhoto(actor.supabase, personId);
  const { data, error } = await actor.supabase
    .from("person")
    .delete()
    .eq("id", personId)
    .select("id");
  if (error) return { error: explain(error) };
  if (!data?.length) return { error: "Orang tidak ditemukan." };
  await removeObject(actor.supabase, photo);

  revalidatePath("/orang");
  redirect("/orang");
}
