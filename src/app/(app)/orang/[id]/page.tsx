import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { canEditPerson, getFamily, getPrivate, getViewer } from "@/lib/data";
import { displayName, lifeSpan, relationsOf, UUID_RE } from "@/lib/family";
import type { MarriageStatus, Person } from "@/lib/types";
import { ActionForm } from "@/components/action-form";
import { Field, inputClass, PersonFields } from "@/components/person-fields";
import { PersonLink } from "@/components/person-link";
import {
  addChildAction,
  addSpouseAction,
  deletePersonAction,
  updatePersonAction,
} from "../actions";

export default function ProfilePage({ params }: PageProps<"/orang/[id]">) {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <Link href="/orang" className="text-sm underline opacity-70">
        ← Daftar orang
      </Link>
      <Suspense fallback={<p className="opacity-60">Memuat…</p>}>
        <Profile params={params} />
      </Suspense>
    </main>
  );
}

const STATUS_LABEL: Record<MarriageStatus, string> = {
  married: "menikah",
  divorced: "cerai",
  widowed: "ditinggal wafat",
};

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

async function Profile({ params }: { params: PageProps<"/orang/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const [viewer, family] = await Promise.all([getViewer(), getFamily()]);
  if (!viewer?.role) notFound();

  const person = family.people.find((p) => p.id === id);
  if (!person) notFound();

  const [priv, canEdit] = await Promise.all([getPrivate(id), canEditPerson(id)]);
  const rel = relationsOf(family, id);
  const isSuper = viewer.role === "super_admin";
  const spouseOptions: Person[] = rel.spouses.map((s) => s.person);

  return (
    <>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{displayName(person)}</h1>
        <p className="text-sm opacity-70">
          {[
            person.gender === "L" ? "Laki-laki" : person.gender === "P" ? "Perempuan" : null,
            person.is_living ? "Masih hidup" : "Sudah wafat",
            lifeSpan(person) || null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <Link href={`/pohon?fokus=${person.id}`} className="inline-block text-sm underline">
          Lihat di pohon
        </Link>
        {!person.verified && (
          <p className="ml-2 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
            Data ini belum dipastikan benar
          </p>
        )}
      </header>

      {(priv?.birth_date || priv?.city || priv?.phone) && (
        <section className="space-y-1 rounded-lg border border-black/10 p-3 text-sm dark:border-white/15">
          {priv.birth_date && <p>Tanggal lahir: {formatDate(priv.birth_date)}</p>}
          {priv.city && <p>Kota/alamat: {priv.city}</p>}
          {priv.phone && <p>Kontak: {priv.phone}</p>}
        </section>
      )}

      {person.bio && <p className="whitespace-pre-line">{person.bio}</p>}

      <Relation title="Orang tua" empty="Belum tercatat.">
        {rel.parents.map((p) => (
          <PersonLink key={p.id} person={p} />
        ))}
      </Relation>

      <Relation title="Pasangan" empty="Belum tercatat.">
        {rel.spouses.map(({ person: s, marriage: m }) => (
          <PersonLink
            key={m.id}
            person={s}
            note={[STATUS_LABEL[m.status], m.start_year ? `sejak ${m.start_year}` : null]
              .filter(Boolean)
              .join(", ")}
          />
        ))}
      </Relation>

      <Relation title={`Anak (${rel.children.length})`} empty="Belum tercatat.">
        {rel.children.map((p) => (
          <PersonLink key={p.id} person={p} />
        ))}
      </Relation>

      <Relation title={`Saudara (${rel.siblings.length})`} empty="Belum tercatat.">
        {rel.siblings.map((p) => (
          <PersonLink key={p.id} person={p} />
        ))}
      </Relation>

      {canEdit ? (
        <section className="space-y-3 border-t border-black/10 pt-4 dark:border-white/15">
          <h2 className="text-lg font-semibold">Kelola data</h2>

          <Panel title="Tambah anak">
            <ActionForm action={addChildAction.bind(null, id)} submitLabel="Tambah anak">
              {spouseOptions.length > 0 && (
                <Field label="Orang tua satunya" hint="Pilih pasangan yang menjadi orang tua lainnya.">
                  <select name="other_parent" defaultValue="" className={inputClass}>
                    <option value="">Tidak dicatat</option>
                    {spouseOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {displayName(s)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <PersonFields />
            </ActionForm>
          </Panel>

          <Panel title="Tambah pasangan">
            <ActionForm action={addSpouseAction.bind(null, id)} submitLabel="Tambah pasangan">
              <Field label="Status pernikahan">
                <select name="status" defaultValue="married" className={inputClass}>
                  <option value="married">Menikah</option>
                  <option value="divorced">Cerai</option>
                  <option value="widowed">Ditinggal wafat</option>
                </select>
              </Field>
              <Field label="Tahun menikah">
                <input
                  name="start_year"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="1975"
                  className={inputClass}
                />
              </Field>
              <PersonFields />
            </ActionForm>
          </Panel>

          <Panel title="Ubah data orang ini">
            <ActionForm action={updatePersonAction.bind(null, id)} submitLabel="Simpan perubahan">
              <PersonFields person={person} priv={priv} />
            </ActionForm>
          </Panel>

          {isSuper && (
            <Panel title="Hapus orang ini" danger>
              <p className="text-sm opacity-80">
                Orang ini dan tautan relasinya dihapus permanen. Anak-anaknya
                tetap ada, tetapi tidak lagi tersambung ke orang ini.
              </p>
              <ActionForm
                action={deletePersonAction.bind(null, id)}
                submitLabel="Hapus permanen"
                pendingLabel="Menghapus…"
                danger
              >
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="confirm" className="h-5 w-5" />
                  <span className="text-sm">Saya yakin ingin menghapus {person.full_name}</span>
                </label>
              </ActionForm>
            </Panel>
          )}
        </section>
      ) : (
        <p className="text-sm opacity-60">
          Anda hanya bisa melihat orang ini. Hubungi admin cabangnya untuk perubahan.
        </p>
      )}
    </>
  );
}

function Relation({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children.length === 0 ? (
        <p className="text-sm opacity-60">{empty}</p>
      ) : (
        <div className="space-y-2">{children}</div>
      )}
    </section>
  );
}

function Panel({
  title,
  danger = false,
  children,
}: {
  title: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      className={`rounded-lg border p-3 ${
        danger
          ? "border-red-300 dark:border-red-800"
          : "border-black/15 dark:border-white/20"
      }`}
    >
      <summary className="cursor-pointer select-none py-1 font-medium">{title}</summary>
      <div className="space-y-3 pt-3">{children}</div>
    </details>
  );
}
