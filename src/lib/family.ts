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
