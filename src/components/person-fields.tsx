import type { Person, PersonPrivate } from "@/lib/types";
import { MAX_BIRTH_ORDER } from "@/lib/person-form";
import { Icon } from "./icons";
import { inputClass } from "./ui";

export { inputClass };

export function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function CheckField({
  name,
  defaultChecked,
  label,
  hint,
}: {
  name: string;
  defaultChecked: boolean;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 transition hover:bg-surface-2">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 size-5 shrink-0 accent-primary"
      />
      <span className="text-sm">
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

type Defaults = {
  person?: Partial<Person>;
  priv?: Partial<PersonPrivate> | null;
};

/** Isian umum orang. Dipakai oleh form tambah orang, anak, pasangan, dan ubah. */
export function PersonFields({ person, priv }: Defaults) {
  const deathYear = person?.death_date?.slice(0, 4) ?? "";
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama lengkap *" className="sm:col-span-2">
          <input
            name="full_name"
            required
            maxLength={150}
            defaultValue={person?.full_name ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Nama panggilan" hint="Misalnya Mbah Kung, Pakde Har, atau Mina.">
          <input
            name="nickname"
            maxLength={60}
            defaultValue={person?.nickname ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Jenis kelamin">
          <select
            name="gender"
            defaultValue={person?.gender ?? ""}
            className={inputClass}
          >
            <option value="">Belum diketahui</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>
        </Field>
        <Field
          label="Anak ke-"
          hint="Urutan di antara saudara kandungnya. Kosongkan bila tidak tahu."
        >
          <input
            name="birth_order"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_BIRTH_ORDER}
            placeholder="1"
            defaultValue={person?.birth_order ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Tahun lahir" hint="Cukup tahunnya bila tanggal lengkap tidak diketahui.">
          <input
            name="birth_year"
            inputMode="numeric"
            maxLength={4}
            placeholder="1950"
            defaultValue={person?.birth_year ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Tahun wafat" hint="Isi hanya jika sudah wafat (hilangkan centang di bawah).">
          <input
            name="death_year"
            inputMode="numeric"
            maxLength={4}
            placeholder="1999"
            defaultValue={deathYear}
            className={inputClass}
          />
        </Field>
      </div>

      <CheckField name="is_living" defaultChecked={person?.is_living ?? true} label="Masih hidup" />

      <fieldset className="space-y-4 rounded-2xl border border-line bg-surface-2/60 p-4">
        <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold">
          <Icon name="lock" className="size-4 text-gold" />
          Data pribadi
        </legend>
        <p className="-mt-1 text-xs text-muted">
          Untuk orang yang masih hidup, bagian ini hanya terlihat oleh admin
          cabangnya dan yang bersangkutan.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tanggal lahir lengkap">
            <input
              type="date"
              name="birth_date"
              defaultValue={priv?.birth_date ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="Kontak (WA/telepon)">
            <input
              name="phone"
              maxLength={40}
              inputMode="tel"
              defaultValue={priv?.phone ?? ""}
              className={inputClass}
            />
          </Field>
          <Field label="Kota / alamat" className="sm:col-span-2">
            <input
              name="city"
              maxLength={100}
              defaultValue={priv?.city ?? ""}
              className={inputClass}
            />
          </Field>
        </div>
      </fieldset>

      <Field label="Catatan singkat / biografi">
        <textarea
          name="bio"
          rows={3}
          maxLength={2000}
          defaultValue={person?.bio ?? ""}
          className={inputClass}
        />
      </Field>
      <CheckField
        name="verified"
        defaultChecked={person?.verified ?? false}
        label="Data sudah dipastikan benar"
        hint="Biarkan kosong bila masih perlu dicek ke keluarga."
      />
    </>
  );
}
