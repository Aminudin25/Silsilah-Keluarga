import type { Gender } from "./types.ts";

export type ParsedPerson = {
  ok: true;
  person: {
    full_name: string;
    nickname: string | null;
    gender: Gender | null;
    birth_year: number | null;
    birth_order: number | null;
    is_living: boolean;
    death_date: string | null;
    death_precision: "year" | "unknown";
    bio: string | null;
    verified: boolean;
  };
  priv: {
    birth_date: string | null;
    birth_precision: "day" | "unknown";
    city: string | null;
    phone: string | null;
  };
  /** true bila ada salah satu isian data privat */
  hasPrivate: boolean;
};
export type ParseError = { ok: false; error: string };

const MIN_YEAR = 1500;

function text(fd: FormData, name: string, max: number, label: string) {
  const raw = fd.get(name);
  const v = typeof raw === "string" ? raw.trim() : "";
  if (v.length > max) throw new Error(`${label} terlalu panjang (maksimal ${max} karakter).`);
  return v === "" ? null : v;
}

function year(fd: FormData, name: string, label: string, maxYear: number) {
  const v = text(fd, name, 4, label);
  if (v === null) return null;
  if (!/^\d{4}$/.test(v)) throw new Error(`${label} harus berupa 4 angka, misalnya 1950.`);
  const n = Number(v);
  if (n < MIN_YEAR || n > maxYear) {
    throw new Error(`${label} harus antara ${MIN_YEAR} dan ${maxYear}.`);
  }
  return n;
}

export const MAX_BIRTH_ORDER = 30;

/** "Anak ke-": kosong, atau bilangan bulat 1..MAX_BIRTH_ORDER. */
export function parseBirthOrder(raw: FormDataEntryValue | null): number | null {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (v === "") return null;
  if (!/^\d{1,2}$/.test(v) || Number(v) < 1 || Number(v) > MAX_BIRTH_ORDER) {
    throw new Error(`"Anak ke-" harus angka 1 sampai ${MAX_BIRTH_ORDER}.`);
  }
  return Number(v);
}

function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function parsePersonForm(
  fd: FormData,
  now: Date = new Date(),
): ParsedPerson | ParseError {
  try {
    const thisYear = now.getUTCFullYear();
    const today = now.toISOString().slice(0, 10);

    const full_name = text(fd, "full_name", 150, "Nama lengkap");
    if (!full_name) return { ok: false, error: "Nama lengkap wajib diisi." };

    const nickname = text(fd, "nickname", 60, "Nama panggilan");
    const genderRaw = fd.get("gender");
    const gender: Gender | null =
      genderRaw === "L" || genderRaw === "P" ? genderRaw : null;
    if (genderRaw && genderRaw !== "" && gender === null) {
      return { ok: false, error: "Jenis kelamin tidak valid." };
    }

    let birth_year = year(fd, "birth_year", "Tahun lahir", thisYear);
    const birth_order = parseBirthOrder(fd.get("birth_order"));
    const is_living = fd.get("is_living") === "on";
    const dYear = year(fd, "death_year", "Tahun wafat", thisYear);

    const birthRaw = text(fd, "birth_date", 10, "Tanggal lahir");
    let birth_date: string | null = null;
    if (birthRaw) {
      if (!isRealDate(birthRaw)) {
        return { ok: false, error: "Tanggal lahir tidak valid." };
      }
      if (birthRaw > today || Number(birthRaw.slice(0, 4)) < MIN_YEAR) {
        return { ok: false, error: "Tanggal lahir di luar rentang yang masuk akal." };
      }
      const y = Number(birthRaw.slice(0, 4));
      if (birth_year !== null && birth_year !== y) {
        return {
          ok: false,
          error: "Tahun lahir tidak sama dengan tahun pada tanggal lahir lengkap.",
        };
      }
      birth_year = y;
      birth_date = birthRaw;
    }

    if (!is_living && dYear !== null && birth_year !== null && dYear < birth_year) {
      return { ok: false, error: "Tahun wafat tidak boleh lebih awal dari tahun lahir." };
    }

    const city = text(fd, "city", 100, "Kota/alamat");
    const phone = text(fd, "phone", 40, "Kontak");
    const bio = text(fd, "bio", 2000, "Biografi");

    return {
      ok: true,
      person: {
        full_name,
        nickname,
        gender,
        birth_year,
        birth_order,
        is_living,
        death_date: !is_living && dYear !== null ? `${dYear}-01-01` : null,
        death_precision: !is_living && dYear !== null ? "year" : "unknown",
        bio,
        verified: fd.get("verified") === "on",
      },
      priv: {
        birth_date,
        birth_precision: birth_date ? "day" : "unknown",
        city,
        phone,
      },
      hasPrivate: Boolean(birth_date || city || phone),
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Isian tidak valid." };
  }
}
