import { displayName, lifeSpan } from "@/lib/family";
import { ROLE_LABEL } from "@/lib/members";
import type { Person, Role } from "@/lib/types";
import { Field, inputClass } from "@/components/person-fields";

/** Isian peran, orang terhubung, dan akar cabang (form tambah & ubah akses). */
export function AccessFields({
  people,
  role = "member",
  personId = null,
  branchRootId = null,
}: {
  people: Person[];
  role?: Role;
  personId?: string | null;
  branchRootId?: string | null;
}) {
  const options = people.map((p) => (
    <option key={p.id} value={p.id}>
      {`${displayName(p)} ${lifeSpan(p)}`.trim()}
    </option>
  ));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Peran" className="sm:col-span-2">
        <select name="role" defaultValue={role} className={inputClass}>
          <option value="member">{ROLE_LABEL.member} — hanya melihat</option>
          <option value="admin">{ROLE_LABEL.admin} — menambah dan mengubah di cabangnya</option>
          <option value="super_admin">{ROLE_LABEL.super_admin} — semua data dan akun</option>
        </select>
      </Field>
      <Field
        label="Akun ini milik siapa di silsilah?"
        hint="Pohon akan langsung fokus ke orang ini, dan dia bisa melihat data pribadinya sendiri."
      >
        <select name="person_id" defaultValue={personId ?? ""} className={inputClass}>
          <option value="">Belum dihubungkan</option>
          {options}
        </select>
      </Field>
      <Field
        label="Akar cabang (khusus admin cabang)"
        hint="Orang paling atas di cabangnya. Admin bisa mengelola keturunannya beserta pasangan mereka."
      >
        <select name="branch_root_id" defaultValue={branchRootId ?? ""} className={inputClass}>
          <option value="">Tidak ada</option>
          {options}
        </select>
      </Field>
    </div>
  );
}
