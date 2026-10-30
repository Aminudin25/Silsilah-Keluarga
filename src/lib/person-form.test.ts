import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePersonForm } from "./person-form.ts";

const NOW = new Date("2026-10-30T00:00:00Z");

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

test("nama wajib diisi", () => {
  const r = parsePersonForm(form({ full_name: "   " }), NOW);
  assert.equal(r.ok, false);
});

test("data lengkap orang yang masih hidup", () => {
  const r = parsePersonForm(
    form({
      full_name: "  Siti Aminah ",
      nickname: "Mina",
      gender: "P",
      birth_year: "1990",
      is_living: "on",
      birth_date: "1990-05-17",
      city: "Surabaya",
      phone: "0812",
      verified: "on",
    }),
    NOW,
  );
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.person.full_name, "Siti Aminah");
  assert.equal(r.person.is_living, true);
  assert.equal(r.person.death_date, null);
  assert.equal(r.person.verified, true);
  assert.equal(r.priv.birth_date, "1990-05-17");
  assert.equal(r.priv.birth_precision, "day");
  assert.equal(r.hasPrivate, true);
});

test("tahun lahir diambil dari tanggal lahir lengkap bila kosong", () => {
  const r = parsePersonForm(form({ full_name: "A", is_living: "on", birth_date: "1985-02-03" }), NOW);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.person.birth_year, 1985);
});

test("tahun lahir yang bertentangan dengan tanggal lahir ditolak", () => {
  const r = parsePersonForm(form({ full_name: "A", is_living: "on", birth_year: "1990", birth_date: "1985-02-03" }), NOW);
  assert.equal(r.ok, false);
});

test("orang wafat menyimpan tahun wafat dengan presisi tahun", () => {
  const r = parsePersonForm(form({ full_name: "Mbah", birth_year: "1900", death_year: "1975" }), NOW);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.person.is_living, false);
  assert.equal(r.person.death_date, "1975-01-01");
  assert.equal(r.person.death_precision, "year");
  assert.equal(r.hasPrivate, false);
});

test("tahun wafat diabaikan jika masih hidup", () => {
  const r = parsePersonForm(form({ full_name: "A", is_living: "on", death_year: "2000" }), NOW);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.person.death_date, null);
});

test("wafat sebelum lahir ditolak", () => {
  const r = parsePersonForm(form({ full_name: "A", birth_year: "1950", death_year: "1940" }), NOW);
  assert.equal(r.ok, false);
});

test("tahun tidak valid ditolak", () => {
  for (const y of ["abc", "19", "3000", "1200"]) {
    const r = parsePersonForm(form({ full_name: "A", is_living: "on", birth_year: y }), NOW);
    assert.equal(r.ok, false, `tahun ${y} seharusnya ditolak`);
  }
});

test("tanggal tidak nyata atau di masa depan ditolak", () => {
  for (const d of ["2020-02-30", "2027-01-01", "bukan-tanggal", "1990-13-01"]) {
    const r = parsePersonForm(form({ full_name: "A", is_living: "on", birth_date: d }), NOW);
    assert.equal(r.ok, false, `tanggal ${d} seharusnya ditolak`);
  }
});

test("jenis kelamin hanya L atau P", () => {
  assert.equal(parsePersonForm(form({ full_name: "A", gender: "X" }), NOW).ok, false);
  const r = parsePersonForm(form({ full_name: "A", gender: "" }), NOW);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.person.gender, null);
});

test("teks terlalu panjang ditolak", () => {
  assert.equal(parsePersonForm(form({ full_name: "x".repeat(151) }), NOW).ok, false);
  assert.equal(parsePersonForm(form({ full_name: "A", bio: "x".repeat(2001) }), NOW).ok, false);
});

test("anak ke-: kosong boleh, angka 1-30 diterima, selain itu ditolak", () => {
  const base = { full_name: "Anak", is_living: "on" };
  const ok = (v: string) => {
    const r = parsePersonForm(form({ ...base, birth_order: v }), NOW);
    return r.ok ? r.person.birth_order : "ditolak";
  };
  assert.equal(ok(""), null);
  assert.equal(ok(" 3 "), 3);
  assert.equal(ok("1"), 1);
  assert.equal(ok("30"), 30);
  assert.equal(ok("0"), "ditolak");
  assert.equal(ok("31"), "ditolak");
  assert.equal(ok("2.5"), "ditolak");
  assert.equal(ok("dua"), "ditolak");
  assert.equal(parsePersonForm(form(base), NOW).ok && true, true);
});
