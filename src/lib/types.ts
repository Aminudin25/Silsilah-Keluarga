export type Gender = "L" | "P";
export type Role = "super_admin" | "admin" | "member";
export type MarriageStatus = "married" | "divorced" | "widowed";

export type Person = {
  id: string;
  full_name: string;
  nickname: string | null;
  gender: Gender | null;
  birth_year: number | null;
  death_date: string | null;
  death_precision: "day" | "month" | "year" | "unknown";
  is_living: boolean;
  photo_path: string | null;
  bio: string | null;
  verified: boolean;
  created_at?: string;
  /** anak ke-berapa di antara saudara kandungnya (boleh kosong) */
  birth_order?: number | null;
  /** Bukan kolom: tautan foto bertanda tangan, diisi oleh getFamily. */
  photo_url?: string | null;
};

export type PersonPrivate = {
  person_id: string;
  birth_date: string | null;
  birth_precision: "day" | "month" | "year" | "unknown";
  city: string | null;
  phone: string | null;
};

export type ParentChild = { parent_id: string; child_id: string };

export type Marriage = {
  id: string;
  person_a: string;
  person_b: string;
  status: MarriageStatus;
  start_year: number | null;
  end_year: number | null;
};

export const PERSON_COLUMNS =
  "id, full_name, nickname, gender, birth_year, death_date, death_precision, is_living, photo_path, bio, verified, created_at, birth_order";
