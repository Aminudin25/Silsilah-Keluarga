import type { Person, PersonPrivate } from "@/lib/types";

export const inputClass =
  "w-full rounded-lg border border-black/20 bg-transparent px-3 py-2 dark:border-white/25";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs opacity-60">{hint}</span>}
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
      <Field label="Nama lengkap *">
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
      <label className="flex items-center gap-2 py-1">
        <input
          type="checkbox"
          name="is_living"
          defaultChecked={person?.is_living ?? true}
          className="h-5 w-5"
        />
        <span className="text-sm font-medium">Masih hidup</span>
      </label>
      <Field label="Tahun wafat" hint="Isi hanya jika sudah wafat (hilangkan centang di atas).">
        <input
          name="death_year"
          inputMode="numeric"
          maxLength={4}
          placeholder="1999"
          defaultValue={deathYear}
          className={inputClass}
        />
      </Field>

      <fieldset className="space-y-3 rounded-lg border border-dashed border-black/25 p-3 dark:border-white/30">
        <legend className="px-1 text-sm font-medium">Data pribadi</legend>
        <p className="text-xs opacity-60">
          Untuk orang yang masih hidup, bagian ini hanya terlihat oleh admin
          cabangnya dan yang bersangkutan.
        </p>
        <Field label="Tanggal lahir lengkap">
          <input
            type="date"
            name="birth_date"
            defaultValue={priv?.birth_date ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="Kota / alamat">
          <input
            name="city"
            maxLength={100}
            defaultValue={priv?.city ?? ""}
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
      <label className="flex items-start gap-2 py-1">
        <input
          type="checkbox"
          name="verified"
          defaultChecked={person?.verified ?? false}
          className="mt-0.5 h-5 w-5"
        />
        <span className="text-sm">
          <span className="font-medium">Data sudah dipastikan benar</span>
          <span className="block text-xs opacity-60">
            Biarkan kosong bila masih perlu dicek ke keluarga.
          </span>
        </span>
      </label>
    </>
  );
}
