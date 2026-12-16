import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultFocus,
  defaultOtherParent,
  displayName,
  familyStats,
  generations,
  initials,
  memorialName,
  needsAttention,
  recentlyAdded,
  relationLine,
  lifeSpan,
  relationsOf,
  searchPeople,
  singleParentChildren,
  sortByBirth,
  type Family,
} from "./family.ts";
import type { Person } from "./types.ts";

function person(id: string, full_name: string, extra: Partial<Person> = {}): Person {
  return {
    id,
    full_name,
    nickname: null,
    gender: null,
    birth_year: null,
    death_date: null,
    death_precision: "unknown",
    is_living: true,
    photo_path: null,
    bio: null,
    verified: false,
    ...extra,
  };
}

// Mbah + Istri -> Anak1, Anak2 (beda ibu: Anak2 anak Mbah + Istri2)
const family: Family = {
  people: [
    person("mbah", "Mbah", { is_living: false, birth_year: 1900, death_date: "1975-01-01" }),
    person("istri", "Istri Mbah", { is_living: false }),
    person("istri2", "Istri Kedua", { is_living: false }),
    person("a1", "Anak Satu", { birth_year: 1930 }),
    person("a2", "Anak Dua", { birth_year: 1935, nickname: "Dua" }),
    person("c1", "Cucu", { birth_year: 1960 }),
  ],
  parentChild: [
    { parent_id: "mbah", child_id: "a1" },
    { parent_id: "istri", child_id: "a1" },
    { parent_id: "mbah", child_id: "a2" },
    { parent_id: "istri2", child_id: "a2" },
    { parent_id: "a1", child_id: "c1" },
  ],
  marriages: [
    { id: "m1", person_a: "mbah", person_b: "istri", status: "widowed", start_year: 1925, end_year: 1950 },
    { id: "m2", person_a: "istri2", person_b: "mbah", status: "married", start_year: 1952, end_year: null },
  ],
};

test("orang tua, anak, dan saudara (termasuk saudara tiri)", () => {
  const r = relationsOf(family, "a1");
  assert.deepEqual(r.parents.map((p) => p.id).sort(), ["istri", "mbah"]);
  assert.deepEqual(r.children.map((p) => p.id), ["c1"]);
  assert.deepEqual(r.siblings.map((p) => p.id), ["a2"]);
});

test("pasangan dibaca dari kedua arah relasi", () => {
  const r = relationsOf(family, "mbah");
  assert.deepEqual(
    r.spouses.map((s) => [s.person.id, s.marriage.status]).sort(),
    [["istri", "widowed"], ["istri2", "married"]],
  );
  assert.deepEqual(relationsOf(family, "istri2").spouses.map((s) => s.person.id), ["mbah"]);
});

test("anak diurutkan dari yang tertua", () => {
  assert.deepEqual(relationsOf(family, "mbah").children.map((p) => p.id), ["a1", "a2"]);
});

test("orang tanpa relasi menghasilkan daftar kosong", () => {
  const r = relationsOf(family, "c1");
  assert.equal(r.children.length, 0);
  assert.equal(r.spouses.length, 0);
  assert.deepEqual(r.parents.map((p) => p.id), ["a1"]);
});

test("sortByBirth menaruh tahun kosong di akhir", () => {
  const sorted = sortByBirth([
    person("x", "Zed"),
    person("y", "Ali", { birth_year: 2000 }),
    person("z", "Budi", { birth_year: 1990 }),
  ]);
  assert.deepEqual(sorted.map((p) => p.id), ["z", "y", "x"]);
});

test("searchPeople: semua kata harus cocok, tidak peduli huruf besar", () => {
  assert.deepEqual(searchPeople(family.people, "anak dua").map((p) => p.id), ["a2"]);
  // cocok sebagian kata: "dua" ada di "Istri Kedua" dan "Anak Dua"
  assert.deepEqual(searchPeople(family.people, "DUA").map((p) => p.id), ["istri2", "a2"]);
  assert.equal(searchPeople(family.people, "   ").length, family.people.length);
  assert.equal(searchPeople(family.people, "tidakada").length, 0);
});

test("displayName dan lifeSpan", () => {
  assert.equal(displayName(person("a", "Siti Aminah", { nickname: "Mina" })), "Siti Aminah (Mina)");
  assert.equal(lifeSpan(person("a", "A", { birth_year: 1990 })), "lahir 1990");
  assert.equal(lifeSpan(person("a", "A", { is_living: false, birth_year: 1900, death_date: "1975-01-01" })), "1900 – 1975");
  assert.equal(lifeSpan(person("a", "A", { is_living: false })), "sudah wafat");
  assert.equal(lifeSpan(person("a", "A", { is_living: false, death_date: "1980-01-01" })), "? – 1980");
});

test("defaultFocus: permintaan, akun, akar cabang, lalu leluhur dengan anak terbanyak", () => {
  assert.equal(defaultFocus(family, { requested: "c1", personId: "a1" }), "c1");
  assert.equal(defaultFocus(family, { requested: "tidak-ada", personId: "a1" }), "a1");
  assert.equal(defaultFocus(family, { personId: "tidak-ada", branchRootId: "a2" }), "a2");
  // tanpa petunjuk: Mbah (tanpa orang tua, 2 anak) menang atas istrinya (1 anak)
  assert.equal(defaultFocus(family), "mbah");
});

test("defaultFocus: silsilah kosong menghasilkan null", () => {
  assert.equal(defaultFocus({ people: [], parentChild: [], marriages: [] }), null);
});

test("initials: dua kata pertama, gelar bertitik dilewati", () => {
  assert.equal(initials("Siti Aminah Rahayu"), "SA");
  assert.equal(initials("  budi  "), "B");
  assert.equal(initials("H. Ahmad Dahlan"), "AD");
  assert.equal(initials("Hj."), "H");
  assert.equal(initials("Ñoño 'Ana'"), "ÑA");
  assert.equal(initials(""), "");
});

test("familyStats: jumlah, masih hidup, belum dicek, dan generasi", () => {
  assert.deepEqual(familyStats(family), { total: 6, living: 3, unverified: 6, generations: 3 });
  assert.deepEqual(familyStats({ people: [], parentChild: [], marriages: [] }), {
    total: 0,
    living: 0,
    unverified: 0,
    generations: 0,
  });
});

test("familyStats: siklus pada data tidak membuat macet", () => {
  const cyclic: Family = {
    people: [person("a", "A"), person("b", "B")],
    parentChild: [
      { parent_id: "a", child_id: "b" },
      { parent_id: "b", child_id: "a" },
    ],
    marriages: [],
  };
  assert.ok(familyStats(cyclic).generations >= 1);
});

test("generasi: leluhur 1, anak 2, cucu 3; menantu ikut pasangannya", () => {
  const withInLaw: Family = {
    ...family,
    people: [...family.people, person("mnt", "Menantu")],
    marriages: [
      ...family.marriages,
      { id: "m3", person_a: "mnt", person_b: "a1", status: "married", start_year: null, end_year: null },
    ],
  };
  const g = generations(withInLaw);
  assert.equal(g.get("mbah"), 1);
  assert.equal(g.get("istri"), 1);
  assert.equal(g.get("a2"), 2);
  assert.equal(g.get("c1"), 3);
  assert.equal(g.get("mnt"), 2);
});

test("generasi tidak berputar pada data bersiklus", () => {
  const loop: Family = {
    people: [person("x", "X"), person("y", "Y")],
    parentChild: [
      { parent_id: "x", child_id: "y" },
      { parent_id: "y", child_id: "x" },
    ],
    marriages: [],
  };
  const g = generations(loop);
  assert.ok((g.get("x") ?? 0) >= 1 && (g.get("y") ?? 0) >= 1);
});

test("baru ditambahkan: urut created_at terbaru, tanpa created_at dilewati", () => {
  const f: Family = {
    people: [
      person("a", "A", { created_at: "2026-01-01T00:00:00Z" }),
      person("b", "B", { created_at: "2026-03-01T00:00:00Z" }),
      person("c", "C"),
    ],
    parentChild: [],
    marriages: [],
  };
  assert.deepEqual(recentlyAdded(f).map((p) => p.id), ["b", "a"]);
});

test("keterangan hubungan: anak dari orang tua, atau pasangan dari", () => {
  assert.match(relationLine(family, "a1"), /^Anak dari (Mbah & Istri Mbah|Istri Mbah & Mbah)$/);
  assert.equal(relationLine(family, "istri2"), "Pasangan dari Mbah");
  assert.equal(relationLine({ ...family, people: [...family.people, person("z", "Z")] }, "z"), "");
});

test("perlu dilengkapi: hanya yang belum dicek, dengan alasan pertama", () => {
  const items = needsAttention(family, 10);
  const reason = Object.fromEntries(items.map((i) => [i.person.id, i.reason]));
  assert.equal(reason.istri, "Tanggal wafat belum diketahui");
  assert.equal(reason.a1, "Data belum dipastikan benar");
  assert.equal(items.length, family.people.length); // semua contoh belum dicek
});

// Kasus nyata: anak ditambahkan dari profil ayah dan dari profil ibu tanpa
// memilih "orang tua satunya", jadi tiap anak hanya punya satu orang tua.
const atmo: Family = {
  people: [
    person("atmo", "Atmodimedjo", { gender: "L" }),
    person("adm", "Adminah", { gender: "P" }),
    person("k1", "Anak Lewat Ayah", { birth_year: 1950 }),
    person("k2", "Anak Lewat Ibu", { birth_year: 1945 }),
    person("k3", "Anak Lengkap", { birth_year: 1955 }),
    person("lain", "Orang Lain"),
    person("k4", "Anak Orang Lain"),
  ],
  parentChild: [
    { parent_id: "atmo", child_id: "k1" },
    { parent_id: "adm", child_id: "k2" },
    { parent_id: "atmo", child_id: "k3" },
    { parent_id: "adm", child_id: "k3" },
    { parent_id: "lain", child_id: "k4" },
  ],
  marriages: [
    { id: "m", person_a: "atmo", person_b: "adm", status: "married", start_year: null, end_year: null },
  ],
};

test("singleParentChildren: anak yang baru tersambung ke salah satu pasangan", () => {
  const fromAtmo = singleParentChildren(atmo, "atmo");
  assert.equal(fromAtmo.length, 1);
  assert.equal(fromAtmo[0].spouse.id, "adm");
  // urut dari yang tertua; anak lengkap dan anak orang lain tidak ikut
  assert.deepEqual(fromAtmo[0].children.map((p) => p.id), ["k2", "k1"]);
  assert.deepEqual(
    singleParentChildren(atmo, "adm")[0].children.map((p) => p.id),
    ["k2", "k1"],
  );
});

test("singleParentChildren: kosong bila tidak punya pasangan atau semua anak lengkap", () => {
  assert.deepEqual(singleParentChildren(atmo, "lain"), []);
  const lengkap: Family = {
    ...atmo,
    parentChild: [
      { parent_id: "atmo", child_id: "k3" },
      { parent_id: "adm", child_id: "k3" },
    ],
  };
  assert.deepEqual(singleParentChildren(lengkap, "atmo"), []);
});

test("defaultOtherParent: satu pasangan, atau satu-satunya yang masih menikah", () => {
  assert.equal(defaultOtherParent(relationsOf(atmo, "atmo").spouses), "adm");
  assert.equal(defaultOtherParent([]), null);
  // Mbah punya dua istri: satu ditinggal wafat, satu masih menikah
  assert.equal(defaultOtherParent(relationsOf(family, "mbah").spouses), "istri2");
  const duaMenikah = relationsOf(family, "mbah").spouses.map((s) => ({
    ...s,
    marriage: { ...s.marriage, status: "married" as const },
  }));
  assert.equal(defaultOtherParent(duaMenikah), null);
});

test("sebutan Alm./Almh. untuk yang sudah wafat, tanpa digandakan", () => {
  const p = (full_name: string, x: Partial<Person> = {}) => person("x", full_name, x);
  assert.equal(memorialName(p("Karto", { is_living: false, gender: "L" })), "Alm. Karto");
  assert.equal(memorialName(p("Sumirah", { is_living: false, gender: "P" })), "Almh. Sumirah");
  assert.equal(memorialName(p("Tanpa Gender", { is_living: false })), "Alm. Tanpa Gender");
  assert.equal(memorialName(p("Rina", { gender: "P" })), "Rina");
  assert.equal(memorialName(p("Alm. Karto", { is_living: false })), "Alm. Karto");
  assert.equal(memorialName(p("Almarhumah Siti", { is_living: false, gender: "P" })), "Almarhumah Siti");
  assert.equal(memorialName(p("Almira", { is_living: false, gender: "P" })), "Almh. Almira");
});

test("sortByBirth: anak ke- dulu, lalu tahun lahir, lalu urutan pendaftaran, lalu nama", () => {
  const at = (i: number) => `2026-10-30T00:00:0${i}Z`;
  // didaftarkan berurutan A, B, C, D tanpa tahun lahir; id acak sengaja tidak urut
  const a = person("z9", "Dodi", { created_at: at(1) });
  const b = person("a1", "Cici", { created_at: at(2) });
  const c = person("m5", "Budi", { created_at: at(3) });
  const d = person("b2", "Ani", { created_at: at(4) });
  assert.deepEqual(sortByBirth([d, c, b, a]).map((p) => p.full_name), ["Dodi", "Cici", "Budi", "Ani"]);

  // "anak ke-" mengalahkan urutan pendaftaran; yang kosong di belakang
  const d1 = { ...d, birth_order: 1 };
  const b2 = { ...b, birth_order: 2 };
  assert.deepEqual(sortByBirth([a, b2, c, d1]).map((p) => p.full_name), ["Ani", "Cici", "Dodi", "Budi"]);

  // tahun lahir dipakai bila "anak ke-" sama-sama kosong
  const tua = person("x", "Tua", { birth_year: 1950, created_at: at(9) });
  assert.equal(sortByBirth([a, tua])[0].full_name, "Tua");
});


test("simulasi CI gagal", () => {
  throw new Error("Simulasi kegagalan CI");
});