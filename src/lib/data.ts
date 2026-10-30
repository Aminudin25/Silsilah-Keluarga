import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Family } from "./family";
import { PHOTO_BUCKET } from "./photos";
import {
  PERSON_COLUMNS,
  type Marriage,
  type ParentChild,
  type Person,
  type PersonPrivate,
  type Role,
} from "./types";

/**
 * Klien Supabase untuk satu request. connection() memastikan pembacaan sesi
 * (yang memakai Date.now()) berjalan saat ada request, bukan saat prerender.
 */
const db = cache(async () => {
  await connection();
  return createClient();
});

export type Viewer = {
  userId: string;
  email: string | undefined;
  role: Role | null;
  personId: string | null;
  branchRootId: string | null;
};

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await db();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profile")
    .select("role, person_id, branch_root_id")
    .eq("user_id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email,
    role: (profile?.role as Role | undefined) ?? null,
    personId: profile?.person_id ?? null,
    branchRootId: profile?.branch_root_id ?? null,
  };
});

const PAGE = 1000; // batas baris per permintaan di Supabase

export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
  label: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(`Gagal memuat ${label}: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Seluruh silsilah (ratusan baris), dimuat sekali per request. */
export const getFamily = cache(async (): Promise<Family> => {
  const supabase = await db();
  const [people, parentChild, marriages] = await Promise.all([
    fetchAll<Person>(
      (from, to) =>
        supabase.from("person").select(PERSON_COLUMNS).order("id").range(from, to),
      "daftar orang",
    ),
    fetchAll<ParentChild>(
      (from, to) =>
        supabase
          .from("parent_child")
          .select("parent_id, child_id")
          .order("child_id")
          .order("parent_id")
          .range(from, to),
      "hubungan orang tua-anak",
    ),
    fetchAll<Marriage>(
      (from, to) =>
        supabase.from("marriage").select("*").order("id").range(from, to),
      "data pernikahan",
    ),
  ]);
  people.sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
  await attachPhotoUrls(supabase, people);
  return { people, parentChild, marriages };
});

const PHOTO_TTL = 60 * 60; // detik; halaman dibuat ulang setiap request

/**
 * Isi photo_url dengan tautan bertanda tangan (bucket privat), satu
 * permintaan untuk semua foto. Foto yang gagal ditandatangani dilewati:
 * orangnya tampil dengan inisial.
 */
async function attachPhotoUrls(
  supabase: Awaited<ReturnType<typeof db>>,
  people: Person[],
): Promise<void> {
  const paths = [...new Set(people.flatMap((p) => (p.photo_path ? [p.photo_path] : [])))];
  if (paths.length === 0) return;
  const { data, error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(paths, PHOTO_TTL);
  if (error || !data) {
    console.error("Gagal membuat tautan foto:", error?.message);
    return;
  }
  const urls = new Map<string, string>();
  for (const row of data) {
    if (row.path && row.signedUrl && !row.error) urls.set(row.path, row.signedUrl);
  }
  for (const p of people) {
    p.photo_url = p.photo_path ? (urls.get(p.photo_path) ?? null) : null;
  }
}

/** Data privat; kosong bila tidak berhak (RLS yang memutuskan). */
export async function getPrivate(personId: string): Promise<PersonPrivate | null> {
  const supabase = await db();
  const { data } = await supabase
    .from("person_private")
    .select("*")
    .eq("person_id", personId)
    .maybeSingle();
  return (data as PersonPrivate | null) ?? null;
}

/** Apakah pemanggil boleh mengubah orang ini (super admin atau admin cabangnya). */
export async function canEditPerson(personId: string): Promise<boolean> {
  const supabase = await db();
  const { data } = await supabase.rpc("in_branch", { target: personId });
  return data === true;
}

/** Akun login beserta aksesnya di silsilah (role null = belum punya akses). */
export type Account = {
  id: string;
  email: string | null;
  createdAt: string | null;
  lastSignIn: string | null;
  role: Role | null;
  personId: string | null;
  branchRootId: string | null;
};

type ProfileRow = { user_id: string; role: Role; person_id: string | null; branch_root_id: string | null };

function toAccount(
  id: string,
  user: { email?: string; created_at?: string; last_sign_in_at?: string } | null,
  profile: ProfileRow | undefined,
): Account {
  return {
    id,
    email: user?.email ?? null,
    createdAt: user?.created_at ?? null,
    lastSignIn: user?.last_sign_in_at ?? null,
    role: profile?.role ?? null,
    personId: profile?.person_id ?? null,
    branchRootId: profile?.branch_root_id ?? null,
  };
}

const ROLE_ORDER: Record<string, number> = { super_admin: 0, admin: 1, member: 2 };

/**
 * Semua akun. HANYA untuk halaman super admin: pemanggil wajib memeriksa
 * peran lebih dulu, karena daftar email dibaca dengan service_role.
 * Tanpa service_role (adminReady false) hanya baris profile yang tampil.
 */
export async function getAccounts(): Promise<{ accounts: Account[]; adminReady: boolean }> {
  const supabase = await db();
  const profiles = await fetchAll<ProfileRow>(
    (from, to) => supabase.from("profile").select("*").order("user_id").range(from, to),
    "daftar akses",
  );
  const byId = new Map(profiles.map((p) => [p.user_id, p]));

  const admin = createAdminClient();
  const users: { id: string; email?: string; created_at?: string; last_sign_in_at?: string }[] = [];
  if (admin) {
    for (let page = 1; ; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error(`Gagal memuat daftar akun: ${error.message}`);
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
  }

  const accounts = admin
    ? users.map((u) => toAccount(u.id, u, byId.get(u.id)))
    : profiles.map((p) => toAccount(p.user_id, null, p));
  accounts.sort(
    (a, b) =>
      (ROLE_ORDER[a.role ?? ""] ?? 3) - (ROLE_ORDER[b.role ?? ""] ?? 3) ||
      (a.email ?? "").localeCompare(b.email ?? ""),
  );
  return { accounts, adminReady: !!admin };
}

/** Satu akun; aturan pemanggilnya sama dengan getAccounts. */
export async function getAccount(id: string): Promise<{ account: Account | null; adminReady: boolean }> {
  const supabase = await db();
  const { data: profile } = await supabase.from("profile").select("*").eq("user_id", id).maybeSingle();
  const admin = createAdminClient();
  if (!admin) {
    return { account: profile ? toAccount(id, null, profile as ProfileRow) : null, adminReady: false };
  }
  const { data, error } = await admin.auth.admin.getUserById(id);
  if (error || !data.user) return { account: null, adminReady: true };
  return { account: toAccount(id, data.user, (profile as ProfileRow | null) ?? undefined), adminReady: true };
}
