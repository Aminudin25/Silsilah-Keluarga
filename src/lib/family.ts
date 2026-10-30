import type { Marriage, ParentChild, Person } from "./types.ts";

export type Family = {
  people: Person[];
  parentChild: ParentChild[];
  marriages: Marriage[];
};

export function displayName(p: Pick<Person, "full_name" | "nickname">): string {
  return p.nickname ? `${p.full_name} (${p.nickname})` : p.full_name;
}

/**
 * Dua huruf untuk avatar: huruf awal dua kata pertama nama lengkap.
 * Gelar bertitik (H., Hj., Dr.) dilewati bila masih ada kata lain.
 */
export function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter((w) => /\p{L}/u.test(w));
  const plain = words.filter((w) => !w.endsWith("."));
  const pick = plain.length > 0 ? plain : words;
  return pick
    .slice(0, 2)
    .map((w) => w.match(/\p{L}/u)![0].toUpperCase())
    .join("");
}

function deathYear(p: Person): number | null {
  return p.death_date ? Number(p.death_date.slice(0, 4)) : null;
}

/** Rentang hidup singkat untuk daftar dan profil. */
export function lifeSpan(p: Person): string {
  const by = p.birth_year;
  if (p.is_living) return by ? `lahir ${by}` : "";
  const dy = deathYear(p);
  if (!by && !dy) return "sudah wafat";
  return `${by ?? "?"} – ${dy ?? "?"}`;
}

/**
 * Nama dengan sebutan untuk yang sudah wafat: "Alm." (laki-laki atau tidak
 * diketahui) dan "Almh." (perempuan). Tidak digandakan bila nama sudah
 * diawali Alm/Almh/Almarhum/Almarhumah.
 */
export function memorialName(p: Pick<Person, "full_name" | "is_living" | "gender">): string {
  const name = p.full_name.trim();
  if (p.is_living || /^alm(h|arhum(ah)?)?\.?(\s|$)/i.test(name)) return name;
  return `${p.gender === "P" ? "Almh." : "Alm."} ${name}`;
}

/** Angka kecil lebih dulu; yang kosong di belakang. */
function byNumber(a: number | null | undefined, b: number | null | undefined): number {
  if (a === b) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a - b;
}

/**
 * Urutan saudara kandung (dipakai profil dan pohon): "anak ke-" yang diisi,
 * lalu tahun lahir, lalu urutan pendaftaran, lalu nama.
 */
export function compareSiblings(a: Person, b: Person): number {
  return (
    byNumber(a.birth_order, b.birth_order) ||
    byNumber(a.birth_year, b.birth_year) ||
    (a.created_at && b.created_at ? a.created_at.localeCompare(b.created_at) : 0) ||
    a.full_name.localeCompare(b.full_name, "id")
  );
}

export function sortByBirth(people: Person[]): Person[] {
  return [...people].sort(compareSiblings);
}

export function relationsOf(family: Family, id: string) {
  const byId = new Map(family.people.map((p) => [p.id, p]));
  const pick = (ids: Iterable<string>) =>
    [...ids].map((i) => byId.get(i)).filter((p): p is Person => !!p);

  const parentIds = new Set(
    family.parentChild.filter((r) => r.child_id === id).map((r) => r.parent_id),
  );
  const childIds = new Set(
    family.parentChild.filter((r) => r.parent_id === id).map((r) => r.child_id),
  );
  const siblingIds = new Set<string>();
  for (const r of family.parentChild) {
    if (parentIds.has(r.parent_id) && r.child_id !== id) {
      siblingIds.add(r.child_id);
    }
  }

  const spouses = family.marriages
    .filter((m) => m.person_a === id || m.person_b === id)
    .flatMap((m) => {
      const other = byId.get(m.person_a === id ? m.person_b : m.person_a);
      return other ? [{ person: other, marriage: m }] : [];
    });

  return {
    parents: pick(parentIds),
    children: sortByBirth(pick(childIds)),
    siblings: sortByBirth(pick(siblingIds)),
    spouses,
  };
}

type SpouseRel = ReturnType<typeof relationsOf>["spouses"][number];

/**
 * Pilihan bawaan "orang tua satunya" saat menambah anak: satu-satunya
 * pasangan, atau satu-satunya yang masih berstatus menikah. Selain itu
 * kosong supaya pengguna memilih sendiri.
 */
export function defaultOtherParent(spouses: SpouseRel[]): string | null {
  if (spouses.length === 1) return spouses[0].person.id;
  const married = spouses.filter((s) => s.marriage.status === "married");
  return married.length === 1 ? married[0].person.id : null;
}

/**
 * Per pasangan: anak yang baru tercatat pada SALAH SATU dari orang ini atau
 * pasangannya (orang tuanya hanya satu). Biasanya anak bersama yang
 * ditambahkan tanpa memilih orang tua satunya; bisa juga anak tiri, jadi
 * pengguna yang memutuskan.
 */
export function singleParentChildren(
  family: Family,
  id: string,
): { spouse: Person; children: Person[] }[] {
  const byId = new Map(family.people.map((p) => [p.id, p]));
  const parentsOf = new Map<string, string[]>();
  for (const r of family.parentChild) {
    parentsOf.set(r.child_id, [...(parentsOf.get(r.child_id) ?? []), r.parent_id]);
  }
  const onlyChildOf = (parentId: string) =>
    [...parentsOf]
      .filter(([, parents]) => parents.length === 1 && parents[0] === parentId)
      .map(([child]) => byId.get(child))
      .filter((p): p is Person => !!p);

  const mine = onlyChildOf(id);
  return relationsOf(family, id)
    .spouses.map(({ person: spouse }) => ({
      spouse,
      children: sortByBirth([...mine, ...onlyChildOf(spouse.id)]),
    }))
    .filter((g) => g.children.length > 0);
}

/** Pencarian nama: semua kata harus muncul di nama lengkap atau panggilan. */
export function searchPeople(people: Person[], query: string): Person[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return people;
  return people.filter((p) => {
    const hay = `${p.full_name} ${p.nickname ?? ""}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}

/** Ringkasan untuk beranda. Generasi = rantai orang tua-anak terpanjang. */
export function familyStats(family: Family) {
  const childrenOf = new Map<string, string[]>();
  for (const r of family.parentChild) {
    childrenOf.set(r.parent_id, [...(childrenOf.get(r.parent_id) ?? []), r.child_id]);
  }
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const depthOf = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return 0; // data rusak (siklus): jangan berputar
    visiting.add(id);
    let d = 1;
    for (const c of childrenOf.get(id) ?? []) d = Math.max(d, 1 + depthOf(c));
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };

  let generations = 0;
  for (const p of family.people) generations = Math.max(generations, depthOf(p.id));

  return {
    total: family.people.length,
    living: family.people.filter((p) => p.is_living).length,
    unverified: family.people.filter((p) => !p.verified).length,
    generations,
  };
}

/**
 * Nomor generasi setiap orang: leluhur tanpa orang tua = 1, anak = orang tua
 * tertua + 1. Menantu (tanpa orang tua tercatat) ikut generasi pasangannya.
 */
export function generations(family: Family): Map<string, number> {
  const parentsOf = new Map<string, string[]>();
  for (const r of family.parentChild) {
    parentsOf.set(r.child_id, [...(parentsOf.get(r.child_id) ?? []), r.parent_id]);
  }
  const spousesOf = new Map<string, string[]>();
  for (const m of family.marriages) {
    spousesOf.set(m.person_a, [...(spousesOf.get(m.person_a) ?? []), m.person_b]);
    spousesOf.set(m.person_b, [...(spousesOf.get(m.person_b) ?? []), m.person_a]);
  }

  const gen = new Map<string, number>();
  const visiting = new Set<string>();
  const byParents = (id: string): number => {
    const known = gen.get(id);
    if (known !== undefined) return known;
    const parents = parentsOf.get(id) ?? [];
    if (parents.length === 0 || visiting.has(id)) return 1; // siklus: berhenti
    visiting.add(id);
    const g = 1 + Math.max(...parents.map(byParents));
    visiting.delete(id);
    gen.set(id, g);
    return g;
  };

  for (const p of family.people) {
    if (parentsOf.has(p.id)) {
      byParents(p.id);
      continue;
    }
    const linked = (spousesOf.get(p.id) ?? []).filter((s) => parentsOf.has(s));
    gen.set(p.id, linked.length > 0 ? Math.min(...linked.map(byParents)) : 1);
  }
  return gen;
}

/** Orang yang paling baru dicatat (butuh created_at). */
export function recentlyAdded(family: Family, limit = 5): Person[] {
  return family.people
    .filter((p) => p.created_at)
    .sort((a, b) => b.created_at!.localeCompare(a.created_at!))
    .slice(0, limit);
}

/** Keterangan singkat hubungan: "Anak dari A & B" atau "Pasangan dari C". */
export function relationLine(family: Family, id: string): string {
  const rel = relationsOf(family, id);
  if (rel.parents.length > 0) {
    return `Anak dari ${rel.parents.map((p) => p.full_name).join(" & ")}`;
  }
  if (rel.spouses.length > 0) return `Pasangan dari ${rel.spouses[0].person.full_name}`;
  return "";
}

/** Data yang belum dipastikan, beserta hal pertama yang perlu dilengkapi. */
export function needsAttention(
  family: Family,
  limit = 4,
): { person: Person; reason: string }[] {
  return family.people
    .filter((p) => !p.verified)
    .map((p) => ({
      person: p,
      reason: !p.is_living && !p.death_date
        ? "Tanggal wafat belum diketahui"
        : !p.birth_year
          ? "Tahun lahir belum diisi"
          : "Data belum dipastikan benar",
    }))
    .slice(0, limit);
}

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Orang yang pertama kali difokuskan di pohon: yang diminta (bila ada),
 * lalu akun itu sendiri, lalu akar cabang adminnya, lalu leluhur tertua
 * (tanpa orang tua, anak terbanyak) supaya Mbah muncul lebih dulu.
 */
export function defaultFocus(
  family: Family,
  opts: { requested?: string | null; personId?: string | null; branchRootId?: string | null } = {},
): string | null {
  const exists = (id?: string | null): id is string =>
    !!id && family.people.some((p) => p.id === id);
  if (exists(opts.requested)) return opts.requested;
  if (exists(opts.personId)) return opts.personId;
  if (exists(opts.branchRootId)) return opts.branchRootId;

  const hasParent = new Set(family.parentChild.map((r) => r.child_id));
  const kids = new Map<string, number>();
  for (const r of family.parentChild) kids.set(r.parent_id, (kids.get(r.parent_id) ?? 0) + 1);
  const roots = family.people.filter((p) => !hasParent.has(p.id));
  const pool = roots.length > 0 ? roots : family.people;
  const best = [...pool].sort((a, b) => {
    const ka = kids.get(a.id) ?? 0;
    const kb = kids.get(b.id) ?? 0;
    if (ka !== kb) return kb - ka;
    if (a.birth_year !== b.birth_year) {
      if (a.birth_year == null) return 1;
      if (b.birth_year == null) return -1;
      return a.birth_year - b.birth_year;
    }
    return a.full_name.localeCompare(b.full_name, "id");
  })[0];
  return best?.id ?? null;
}
