import {
  displayName,
  generations,
  initials,
  lifeSpan,
  memorialName,
  sortByBirth,
  type Family,
} from "./family.ts";
import type { MarriageStatus } from "./types.ts";

/** Format data yang diminta library family-chart. */
export type TreeDatum = {
  id: string;
  data: {
    gender: "M" | "F";
    name: string;
    nickname: string;
    /** nama untuk kartu, dengan "Alm."/"Almh." bila sudah wafat */
    title: string;
    /** tahun lahir – wafat di bawah lingkaran ("" bila tidak diketahui) */
    span: string;
    verified: boolean;
    living: boolean;
    /** tautan foto bertanda tangan, atau "" (kartu memakai inisial) */
    photo: string;
    initials: string;
    gen: number;
    /** peringkat urutan saudara (compareSiblings); dipakai sortChildrenFunction */
    order: number;
    /** id pasangan -> keterangan pada garis pasangan ("cerai", dst.) */
    spouseNotes: Record<string, string>;
  };
  rels: { parents: string[]; spouses: string[]; children: string[] };
};

// Hanya "cerai" yang diberi label; "ditinggal wafat" sudah terlihat dari
// tahun hidup pada kartu pasangan.
const NOTE: Partial<Record<MarriageStatus, string>> = {
  divorced: "cerai",
};

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Library mewajibkan gender M/F. Bila gender belum diisi, ambil lawan dari
 * pasangan (atau sesama orang tua anaknya); sisanya ditentukan stabil dari id.
 */
function resolveGenders(
  family: Family,
  spouses: Map<string, Set<string>>,
  coparents: Map<string, Set<string>>,
): Map<string, "M" | "F"> {
  const result = new Map<string, "M" | "F">();
  for (const p of family.people) {
    if (p.gender === "L") result.set(p.id, "M");
    else if (p.gender === "P") result.set(p.id, "F");
  }
  const opposite = (g: "M" | "F") => (g === "M" ? "F" : "M");
  const partnersOf = (id: string) => [
    ...(spouses.get(id) ?? []),
    ...(coparents.get(id) ?? []),
  ];

  const unknown = family.people.filter((p) => !result.has(p.id));
  // Ulangi: satu penentuan bisa membuka penentuan lain.
  for (let changed = true; changed; ) {
    changed = false;
    for (const p of unknown) {
      if (result.has(p.id)) continue;
      const known = partnersOf(p.id).find((o) => result.has(o));
      if (known) {
        result.set(p.id, opposite(result.get(known)!));
        changed = true;
      }
    }
  }
  // Pasangan yang sama-sama belum diketahui: yang id-nya lebih kecil = M.
  for (const p of unknown) {
    if (result.has(p.id)) continue;
    const partner = partnersOf(p.id).find((o) => !result.has(o));
    result.set(p.id, partner && partner < p.id ? "F" : "M");
    if (partner && !result.has(partner)) {
      result.set(partner, result.get(p.id) === "M" ? "F" : "M");
    }
  }
  return result;
}

export function toTreeData(family: Family): TreeDatum[] {
  const ids = new Set(family.people.map((p) => p.id));

  // Maksimal dua orang tua per anak (batas library); relasi tetap simetris.
  const parentsOf = new Map<string, string[]>();
  for (const r of [...family.parentChild].sort((a, b) =>
    a.parent_id.localeCompare(b.parent_id),
  )) {
    if (!ids.has(r.parent_id) || !ids.has(r.child_id)) continue;
    const list = parentsOf.get(r.child_id) ?? [];
    if (list.length < 2 && !list.includes(r.parent_id)) list.push(r.parent_id);
    parentsOf.set(r.child_id, list);
  }
  // Satu peringkat global yang konsisten dengan compareSiblings, supaya anak
  // tampil berurutan (bukan menurut id acak dari database).
  const order = new Map(sortByBirth(family.people).map((p, i) => [p.id, i]));
  const childrenOf = new Map<string, string[]>();
  for (const [child, parents] of parentsOf) {
    for (const parent of parents) {
      const list = childrenOf.get(parent) ?? [];
      list.push(child);
      childrenOf.set(parent, list);
    }
  }
  for (const list of childrenOf.values()) {
    list.sort((a, b) => order.get(a)! - order.get(b)!);
  }

  const spouses = new Map<string, Set<string>>();
  const notes = new Map<string, Record<string, string>>();
  const link = (a: string, b: string, note?: string) => {
    (spouses.get(a) ?? spouses.set(a, new Set()).get(a)!).add(b);
    if (note) notes.set(a, { ...(notes.get(a) ?? {}), [b]: note });
  };
  for (const m of family.marriages) {
    if (!ids.has(m.person_a) || !ids.has(m.person_b)) continue;
    link(m.person_a, m.person_b, NOTE[m.status]);
    link(m.person_b, m.person_a, NOTE[m.status]);
  }

  const coparents = new Map<string, Set<string>>();
  for (const parents of parentsOf.values()) {
    if (parents.length === 2) {
      const [a, b] = parents;
      (coparents.get(a) ?? coparents.set(a, new Set()).get(a)!).add(b);
      (coparents.get(b) ?? coparents.set(b, new Set()).get(b)!).add(a);
    }
  }

  const gender = resolveGenders(family, spouses, coparents);
  const gen = generations(family);

  return family.people.map((p) => ({
    id: p.id,
    data: {
      gender: gender.get(p.id) ?? "M",
      name: p.full_name,
      nickname: p.nickname ?? "",
      title: memorialName(p),
      span: p.is_living || p.birth_year || p.death_date ? lifeSpan(p) : "",
      verified: p.verified,
      living: p.is_living,
      photo: p.photo_url ?? "",
      initials: initials(p.full_name) || "?",
      gen: gen.get(p.id) ?? 1,
      order: order.get(p.id)!,
      spouseNotes: notes.get(p.id) ?? {},
    },
    rels: {
      parents: (parentsOf.get(p.id) ?? []).sort((a, b) => {
        // ayah (M) lebih dulu, lalu ibu (F)
        return (gender.get(a) === "M" ? 0 : 1) - (gender.get(b) === "M" ? 0 : 1);
      }),
      spouses: [...(spouses.get(p.id) ?? [])],
      children: childrenOf.get(p.id) ?? [],
    },
  }));
}

/** Hanya tautan http(s) yang boleh menjadi src gambar di kartu. */
function safeImageUrl(url: string): string | null {
  return /^https?:\/\//i.test(url) ? url : null;
}

/** Isi kartu pohon. Semua teks di-escape karena dipasang lewat innerHTML. */
export function cardHtml(d: TreeDatum["data"]): string {
  const src = safeImageUrl(d.photo);
  const avatar = src
    ? `<img src="${escapeHtml(src)}" alt="" loading="lazy">`
    : escapeHtml(d.initials);
  const flag = d.verified ? "" : `<span class="ft-flag" title="Belum dipastikan benar">?</span>`;
  return `
    <div class="card-inner ft-card ${d.living ? "" : "ft-gone"} ${d.gen === 1 ? "ft-elder" : ""}">
      <span class="ft-name">${escapeHtml(d.title)}</span>
      <span class="ft-avatar">${avatar}${flag}</span>
      <span class="ft-years">${escapeHtml(d.span)}</span>
    </div>`;
}

// displayName diekspor ulang agar pemanggil tidak perlu dua impor
export { displayName };
