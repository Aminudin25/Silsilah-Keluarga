import { test } from "node:test";
import assert from "node:assert/strict";
import { cardHtml, escapeHtml, toTreeData } from "./tree-data.ts";
import type { Family } from "./family.ts";
import type { Person } from "./types.ts";

function person(id: string, full_name: string, extra: Partial<Person> = {}): Person {
  return {
    id, full_name, nickname: null, gender: null, birth_year: null, death_date: null,
    death_precision: "unknown", is_living: true, photo_path: null, bio: null, verified: true,
    ...extra,
  };
}

const family: Family = {
  people: [
    person("a-mbah", "Mbah", { gender: "L", is_living: false }),
    person("b-istri", "Istri"),                  // gender kosong -> lawan dari Mbah
    person("c-anak", "Anak"),                    // gender kosong, tanpa pasangan
    person("d-x", "Ortu X"),                     // kedua orang tua tanpa gender
    person("e-y", "Ortu Y"),
    person("f-kid", "Kid"),
    person("g-extra", "Orang tua ketiga", { gender: "L" }),
  ],
  parentChild: [
    { parent_id: "a-mbah", child_id: "c-anak" },
    { parent_id: "b-istri", child_id: "c-anak" },
    { parent_id: "d-x", child_id: "f-kid" },
    { parent_id: "e-y", child_id: "f-kid" },
    { parent_id: "g-extra", child_id: "f-kid" }, // melebihi batas dua orang tua
  ],
  marriages: [
    { id: "m1", person_a: "a-mbah", person_b: "b-istri", status: "divorced", start_year: null, end_year: null },
    { id: "m2", person_a: "d-x", person_b: "e-y", status: "widowed", start_year: null, end_year: null },
  ],
};
const data = toTreeData(family);
const get = (id: string) => data.find((d) => d.id === id)!;

test("gender kosong diisi lawan dari pasangan", () => {
  assert.equal(get("a-mbah").data.gender, "M");
  assert.equal(get("b-istri").data.gender, "F");
});

test("dua orang tua tanpa gender mendapat M dan F yang berbeda", () => {
  const g = [get("d-x").data.gender, get("e-y").data.gender].sort();
  assert.deepEqual(g, ["F", "M"]);
});

test("pasangan dibuat timbal balik beserta keterangannya", () => {
  assert.deepEqual(get("a-mbah").rels.spouses, ["b-istri"]);
  assert.deepEqual(get("b-istri").rels.spouses, ["a-mbah"]);
  assert.equal(get("a-mbah").data.spouseNotes["b-istri"], "cerai");
  assert.equal(get("b-istri").data.spouseNotes["a-mbah"], "cerai");
  // "ditinggal wafat" tidak diberi label di garis pasangan
  assert.deepEqual(get("d-x").data.spouseNotes, {});
});

test("relasi orang tua-anak simetris dan ayah ditaruh lebih dulu", () => {
  assert.deepEqual(get("c-anak").rels.parents, ["a-mbah", "b-istri"]);
  assert.deepEqual(get("a-mbah").rels.children, ["c-anak"]);
  assert.deepEqual(get("b-istri").rels.children, ["c-anak"]);
});

test("anak dengan lebih dari dua orang tua dipangkas, tanpa relasi yatim", () => {
  const parents = get("f-kid").rels.parents;
  assert.equal(parents.length, 2);
  for (const p of parents) assert.ok(get(p).rels.children.includes("f-kid"));
  // orang tua yang terpangkas tidak menyimpan anak itu
  const dropped = ["d-x", "e-y", "g-extra"].filter((p) => !parents.includes(p));
  assert.equal(dropped.length, 1);
  assert.ok(!get(dropped[0]).rels.children.includes("f-kid"));
});

test("semua id di rels menunjuk ke orang yang ada", () => {
  const ids = new Set(data.map((d) => d.id));
  for (const d of data)
    for (const r of [...d.rels.parents, ...d.rels.spouses, ...d.rels.children])
      assert.ok(ids.has(r), `${d.id} -> ${r}`);
});

test("escapeHtml dan kartu tidak meloloskan HTML dari nama", () => {
  assert.equal(escapeHtml(`<img src=x onerror="a()">&'`), "&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;");
  const evil = { ...get("c-anak").data, title: `<script>alert(1)</script>`, span: `"><b>x</b>` };
  const html = cardHtml(evil);
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<b>x</b>"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("kartu memakai foto bila ada, selain itu inisial; tautan selain http ditolak", () => {
  const base = get("c-anak").data;
  const withPhoto = cardHtml({ ...base, photo: 'https://x.supabase.co/o/a.webp?token=1&"x' });
  assert.ok(withPhoto.includes('<img src="https://x.supabase.co/o/a.webp?token=1&amp;&quot;x"'));
  const noPhoto = cardHtml({ ...base, photo: "" });
  assert.ok(!noPhoto.includes("<img"));
  assert.ok(noPhoto.includes(`<span class="ft-avatar">${base.initials}</span>`));
  assert.ok(!cardHtml({ ...base, photo: "javascript:alert(1)" }).includes("<img"));
});

test("kartu bulat: nama di atas, lingkaran, tahun di bawah; leluhur diberi kelas sesepuh", () => {
  const mbah = get("a-mbah").data;
  assert.equal(mbah.gen, 1);
  const html = cardHtml(mbah);
  assert.ok(html.includes("ft-elder"));
  const order = ["ft-name", "ft-avatar", "ft-years"].map((c) => html.indexOf(`class="${c}"`));
  assert.ok(order.every((i) => i >= 0) && order[0] < order[1] && order[1] < order[2]);
});

test("kartu orang wafat diawali Alm./Almh., tahun lahir–wafat di bawah", () => {
  const base = get("c-anak").data;
  const html = cardHtml({ ...base, title: "Alm. Budi", span: "1940 – 2001" });
  assert.ok(html.includes('<span class="ft-name">Alm. Budi</span>'));
  assert.ok(html.includes('<span class="ft-years">1940 – 2001</span>'));
});

test("kartu orang yang belum dicek diberi penanda, yang wafat diberi kelas khusus", () => {
  const html = cardHtml({ ...get("a-mbah").data, verified: false });
  assert.ok(html.includes("ft-flag"));
  assert.ok(html.includes("ft-gone"));
});

test("anak di pohon berurutan sesuai pendaftaran, bukan id acak", () => {
  const at = (i: number) => `2026-10-30T00:00:0${i}Z`;
  const fam: Family = {
    people: [
      person("ayah", "Ayah", { gender: "L" }),
      person("zz", "Pertama", { created_at: at(1) }),
      person("aa", "Kedua", { created_at: at(2) }),
      person("mm", "Ketiga", { created_at: at(3), birth_order: null }),
    ],
    parentChild: [
      { parent_id: "ayah", child_id: "mm" },
      { parent_id: "ayah", child_id: "aa" },
      { parent_id: "ayah", child_id: "zz" },
    ],
    marriages: [],
  };
  const tree = toTreeData(fam);
  const ayah = tree.find((d) => d.id === "ayah")!;
  assert.deepEqual(ayah.rels.children, ["zz", "aa", "mm"]);
  const rank = (id: string) => tree.find((d) => d.id === id)!.data.order;
  assert.ok(rank("zz") < rank("aa") && rank("aa") < rank("mm"));
});
