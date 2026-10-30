import type { Marriage, ParentChild, Person } from "./types.ts";

export type Family = {
  people: Person[];
  parentChild: ParentChild[];
  marriages: Marriage[];
};

export function displayName(p: Pick<Person, "full_name" | "nickname">): string {
  return p.nickname ? `${p.full_name} (${p.nickname})` : p.full_name;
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

export function sortByBirth(people: Person[]): Person[] {
  return [...people].sort((a, b) => {
    if (a.birth_year !== b.birth_year) {
      if (a.birth_year == null) return 1;
      if (b.birth_year == null) return -1;
      return a.birth_year - b.birth_year;
    }
    return a.full_name.localeCompare(b.full_name, "id");
  });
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

/** Pencarian nama: semua kata harus muncul di nama lengkap atau panggilan. */
export function searchPeople(people: Person[], query: string): Person[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return people;
  return people.filter((p) => {
    const hay = `${p.full_name} ${p.nickname ?? ""}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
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
