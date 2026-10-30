import { UUID_RE } from "./family.ts";
import type { Role } from "./types.ts";

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super admin",
  admin: "Admin cabang",
  member: "Anggota",
};

const ROLES: Role[] = ["member", "admin", "super_admin"];

export type MemberAccess = {
  role: Role;
  /** orang di silsilah yang menjadi pemilik akun ini (boleh kosong) */
  person_id: string | null;
  /** akar cabang; wajib untuk admin, selain itu dikosongkan */
  branch_root_id: string | null;
};

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function uuidOrNull(v: FormDataEntryValue | null): string | null {
  return typeof v === "string" && UUID_RE.test(v) ? v : null;
}

/** Isian peran, orang terhubung, dan akar cabang dari form anggota. */
export function parseAccess(fd: FormData): Parsed<MemberAccess> {
  const role = fd.get("role");
  if (typeof role !== "string" || !ROLES.includes(role as Role)) {
    return { ok: false, error: "Pilih peran yang valid." };
  }
  const branch = uuidOrNull(fd.get("branch_root_id"));
  if (role === "admin" && !branch) {
    return { ok: false, error: "Admin cabang wajib punya akar cabang." };
  }
  return {
    ok: true,
    value: {
      role: role as Role,
      person_id: uuidOrNull(fd.get("person_id")),
      branch_root_id: role === "admin" ? branch : null,
    },
  };
}

// Sederhana tapi cukup: Supabase memeriksa ulang saat membuat akun.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseNewMember(fd: FormData): Parsed<MemberAccess & { email: string }> {
  const raw = fd.get("email");
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return { ok: false, error: "Alamat email tidak valid." };
  }
  const access = parseAccess(fd);
  if (!access.ok) return access;
  return { ok: true, value: { ...access.value, email } };
}

/** Keterangan login terakhir, dalam WIB. */
export function formatWhen(iso: string | null): string {
  if (!iso) return "belum pernah masuk";
  return `terakhir masuk ${new Date(iso).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
}

/**
 * Super admin tidak boleh menurunkan perannya sendiri atau menghapus akunnya
 * sendiri, supaya silsilah tidak kehilangan pengelola.
 */
export function selfChangeError(
  actorId: string,
  targetId: string,
  change: { role?: Role } | "delete",
): string | null {
  if (actorId !== targetId) return null;
  if (change === "delete") return "Anda tidak bisa menghapus akun Anda sendiri.";
  if (change.role && change.role !== "super_admin") {
    return "Anda tidak bisa menurunkan peran Anda sendiri. Minta super admin lain melakukannya.";
  }
  return null;
}
