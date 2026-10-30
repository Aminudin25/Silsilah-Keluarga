import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAccess, parseNewMember, selfChangeError } from "./members.ts";

const ID = "10000000-0000-0000-0000-000000000001";
const ID2 = "10000000-0000-0000-0000-000000000002";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

test("parseAccess: anggota biasa, orang terhubung opsional", () => {
  assert.deepEqual(parseAccess(form({ role: "member", person_id: ID })), {
    ok: true,
    value: { role: "member", person_id: ID, branch_root_id: null },
  });
  assert.deepEqual(parseAccess(form({ role: "member", person_id: "" })), {
    ok: true,
    value: { role: "member", person_id: null, branch_root_id: null },
  });
});

test("parseAccess: admin wajib punya akar cabang; selain admin cabang dikosongkan", () => {
  assert.equal(parseAccess(form({ role: "admin" })).ok, false);
  assert.equal(parseAccess(form({ role: "admin", branch_root_id: "bukan-uuid" })).ok, false);
  assert.deepEqual(parseAccess(form({ role: "admin", branch_root_id: ID2 })), {
    ok: true,
    value: { role: "admin", person_id: null, branch_root_id: ID2 },
  });
  const sa = parseAccess(form({ role: "super_admin", branch_root_id: ID2 }));
  assert.ok(sa.ok && sa.value.branch_root_id === null);
});

test("parseAccess: peran tidak dikenal ditolak", () => {
  assert.equal(parseAccess(form({ role: "owner" })).ok, false);
  assert.equal(parseAccess(form({})).ok, false);
});

test("parseNewMember: email dirapikan dan diperiksa", () => {
  const r = parseNewMember(form({ email: "  Budi@Contoh.COM ", role: "member" }));
  assert.ok(r.ok && r.value.email === "budi@contoh.com");
  assert.equal(parseNewMember(form({ email: "budi@", role: "member" })).ok, false);
  assert.equal(parseNewMember(form({ email: "budi contoh@x.com", role: "member" })).ok, false);
  // email benar tapi peran salah tetap ditolak
  assert.equal(parseNewMember(form({ email: "a@b.co", role: "x" })).ok, false);
});

test("selfChangeError: tidak bisa menurunkan peran atau menghapus akun sendiri", () => {
  assert.ok(selfChangeError(ID, ID, "delete"));
  assert.ok(selfChangeError(ID, ID, { role: "admin" }));
  assert.equal(selfChangeError(ID, ID, { role: "super_admin" }), null);
  assert.equal(selfChangeError(ID, ID2, "delete"), null);
  assert.equal(selfChangeError(ID, ID2, { role: "member" }), null);
});
