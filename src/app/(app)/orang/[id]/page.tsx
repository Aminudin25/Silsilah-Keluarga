import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { canEditPerson, getFamily, getPrivate, getViewer } from "@/lib/data";
import {
  defaultOtherParent,
  displayName,
  generations,
  lifeSpan,
  relationsOf,
  singleParentChildren,
  UUID_RE,
} from "@/lib/family";
import type { MarriageStatus, Person } from "@/lib/types";
import { ActionForm } from "@/components/action-form";
import { Icon, type IconName } from "@/components/icons";
import { Field, inputClass, PersonFields } from "@/components/person-fields";
import { PersonLink } from "@/components/person-link";
import { PhotoForm } from "@/components/photo-form";
import { MAX_BIRTH_ORDER } from "@/lib/person-form";
import {
  Avatar,
  BackLink,
  Badge,
  btnPrimary,
  cardClass,
  GenBadge,
  Notice,
  Skeleton,
  UnverifiedBadge,
} from "@/components/ui";
import {
  addChildAction,
  addSpouseAction,
  deletePersonAction,
  linkSharedChildrenAction,
  reorderChildrenAction,
  removePhotoAction,
  updatePersonAction,
  uploadPhotoAction,
} from "../actions";

export default function ProfilePage({ params }: PageProps<"/orang/[id]">) {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <BackLink href="/orang">Daftar orang</BackLink>
      <Suspense fallback={<Skeleton rows={4} />}>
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
  const span = lifeSpan(person);
  const gen = generations(family).get(person.id);
  const hasPrivate = !!(priv?.birth_date || priv?.city || priv?.phone);
  const unshared = canEdit ? singleParentChildren(family, id) : [];
  const myChildIds = new Set(rel.children.map((c) => c.id));
  // Saran "anak ke-" untuk anak baru: setelah nomor terbesar yang ada.
  const nextBirthOrder = Math.min(
    MAX_BIRTH_ORDER,
    Math.max(rel.children.length, ...rel.children.map((c) => c.birth_order ?? 0)) + 1,
  );

  return (
    <>
      <header className={`${cardClass} overflow-hidden`}>
        <div
          aria-hidden="true"
          className="h-24 bg-deep bg-[repeating-linear-gradient(135deg,rgb(242_198_109/0.14)_0_2px,transparent_2px_18px)]"
        />
        <div className="flex flex-col items-center gap-4 px-6 pb-6 text-center sm:flex-row sm:items-end sm:px-8 sm:text-left">
          <Avatar
            person={person}
            size="xl"
            tone={gen === 1 ? "saffron" : "green"}
            className="-mt-14 border-[6px] border-surface"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <h1 className="text-3xl leading-tight font-extrabold tracking-tight">
                {person.full_name}
              </h1>
              {person.nickname && (
                <p className="text-muted">
                  Dipanggil <span className="font-semibold text-ink">{person.nickname}</span>
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              <GenBadge gen={gen} />
              {person.gender && (
                <Badge>{person.gender === "L" ? "Laki-laki" : "Perempuan"}</Badge>
              )}
              <Badge tone={person.is_living ? "green" : "neutral"}>
                {person.is_living ? "Masih hidup" : "Sudah wafat"}
              </Badge>
              {span && <Badge>{span}</Badge>}
              {!person.verified && <UnverifiedBadge />}
            </div>
          </div>
          <Link href={`/pohon?fokus=${person.id}`} className={`${btnPrimary} shrink-0`}>
            <Icon name="tree" className="size-4" />
            Lihat di pohon
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <section className={`${cardClass} space-y-3 p-6`}>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Icon name="book" className="size-5 text-primary" />
              Cerita singkat
            </h2>
            {person.bio ? (
              <p className="leading-relaxed whitespace-pre-line">{person.bio}</p>
            ) : (
              <p className="text-sm text-muted">
                Belum ada cerita.{canEdit && " Tambahkan lewat “Ubah data orang ini” di bawah."}
              </p>
            )}
          </section>

          <section className={`${cardClass} space-y-5 p-6`}>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Icon name="users" className="size-5 text-primary" />
              Keluarga
            </h2>
            {unshared.map(({ spouse, children }) => (
              <div
                key={spouse.id}
                className="space-y-3 rounded-2xl border border-gold/30 bg-gold-soft p-4"
              >
                <div className="flex items-start gap-3">
                  <Icon name="help" className="mt-0.5 size-5 text-gold" />
                  <p className="text-sm">
                    Anak berikut baru tercatat sebagai anak <strong>salah satu</strong> dari{" "}
                    {person.full_name} dan {spouse.full_name}, jadi di pohon garisnya hanya
                    turun dari satu orang tua. Centang yang merupakan anak mereka berdua.
                  </p>
                </div>
                <ActionForm
                  action={linkSharedChildrenAction.bind(null, id, spouse.id)}
                  submitLabel={`Jadikan anak ${person.full_name} & ${spouse.full_name}`}
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    {children.map((c) => (
                      <label
                        key={c.id}
                        className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5"
                      >
                        <input
                          type="checkbox"
                          name="child"
                          value={c.id}
                          defaultChecked
                          className="size-5 shrink-0 accent-primary"
                        />
                        <span className="min-w-0 text-sm">
                          <span className="block truncate font-semibold">{c.full_name}</span>
                          <span className="block truncate text-xs text-muted">
                            sekarang: anak {myChildIds.has(c.id) ? person.full_name : spouse.full_name}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </ActionForm>
              </div>
            ))}
            <Relation title="Orang tua">
              {rel.parents.map((p) => (
                <PersonLink key={p.id} person={p} />
              ))}
            </Relation>
            <Relation title="Pasangan">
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
            <Relation title="Anak">
              {rel.children.map((p) => (
                <PersonLink
                  key={p.id}
                  person={p}
                  note={p.birth_order ? `anak ke-${p.birth_order}` : undefined}
                />
              ))}
            </Relation>
            <Relation title="Saudara">
              {rel.siblings.map((p) => (
                <PersonLink key={p.id} person={p} />
              ))}
            </Relation>
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-6">
          <section className={`${cardClass} space-y-4 p-6`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">Data pribadi</h2>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <Icon name="lock" className="size-3.5" />
                Hanya keluarga
              </span>
            </div>
            {hasPrivate ? (
              <dl className="space-y-3 text-sm">
                {priv!.birth_date && (
                  <InfoRow icon="calendar" label="Tanggal lahir" value={formatDate(priv!.birth_date)} />
                )}
                {priv!.city && <InfoRow icon="mapPin" label="Kota / alamat" value={priv!.city} />}
                {priv!.phone && <InfoRow icon="phone" label="Kontak" value={priv!.phone} />}
              </dl>
            ) : (
              <p className="text-sm text-muted">Belum ada data pribadi yang bisa Anda lihat.</p>
            )}
          </section>

          {canEdit && (
            <section className={`${cardClass} space-y-4 p-6`}>
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <Icon name="camera" className="size-5 text-primary" />
                Foto
              </h2>
              <PhotoForm
                upload={uploadPhotoAction.bind(null, id)}
                remove={removePhotoAction.bind(null, id)}
                hasPhoto={!!person.photo_path}
              />
            </section>
          )}
        </aside>
      </div>

      {canEdit ? (
        <section className="space-y-3 pt-2">
          <div>
            <h2 className="text-xl font-extrabold">Kelola data</h2>
            <p className="text-sm text-muted">Tambah keluarga atau perbaiki data {displayName(person)}.</p>
          </div>

          <Panel icon="userPlus" title="Tambah anak">
            <ActionForm action={addChildAction.bind(null, id)} submitLabel="Tambah anak">
              {spouseOptions.length > 0 && (
                <Field
                  label="Orang tua satunya (ayah/ibu anak ini)"
                  hint={
                    defaultOtherParent(rel.spouses)
                      ? "Sudah dipilihkan pasangannya. Pilih “Tidak dicatat” hanya bila anak ini dari hubungan lain."
                      : "Pilih pasangan yang menjadi orang tua lainnya, supaya anak tersambung ke keduanya."
                  }
                >
                  <select
                    name="other_parent"
                    defaultValue={defaultOtherParent(rel.spouses) ?? ""}
                    className={inputClass}
                  >
                    <option value="">Tidak dicatat</option>
                    {spouseOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {displayName(s)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <PersonFields person={{ birth_order: nextBirthOrder }} />
            </ActionForm>
          </Panel>

          {rel.children.length >= 2 && (
            <Panel icon="layers" title="Atur urutan anak">
              <p className="text-sm text-muted">
                Isi anak ke-berapa untuk tiap anak. Urutan ini dipakai di profil dan di pohon.
                Yang dikosongkan diurutkan menurut tahun lahir, lalu urutan pendaftaran.
              </p>
              <ActionForm action={reorderChildrenAction.bind(null, id)} submitLabel="Simpan urutan">
                <ol className="space-y-2">
                  {rel.children.map((c, i) => (
                    <li
                      key={c.id}
                      className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2"
                    >
                      <label className="flex shrink-0 items-center gap-2 text-sm text-muted">
                        Anak ke-
                        <input
                          name={`order:${c.id}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={MAX_BIRTH_ORDER}
                          defaultValue={c.birth_order ?? i + 1}
                          aria-label={`Anak ke-berapa: ${c.full_name}`}
                          className={`${inputClass} w-20 py-1.5 text-center`}
                        />
                      </label>
                      <span className="min-w-0 flex-1 truncate font-semibold">{c.full_name}</span>
                      <span className="shrink-0 text-xs text-muted">{lifeSpan(c)}</span>
                    </li>
                  ))}
                </ol>
              </ActionForm>
            </Panel>
          )}

          <Panel icon="heart" title="Tambah pasangan">
            <ActionForm action={addSpouseAction.bind(null, id)} submitLabel="Tambah pasangan">
              <div className="grid gap-4 sm:grid-cols-2">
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
              </div>
              <PersonFields />
            </ActionForm>
          </Panel>

          <Panel icon="pencil" title="Ubah data orang ini">
            <ActionForm action={updatePersonAction.bind(null, id)} submitLabel="Simpan perubahan">
              <PersonFields person={person} priv={priv} />
            </ActionForm>
          </Panel>

          {isSuper && (
            <Panel icon="trash" title="Hapus orang ini" danger>
              <p className="text-sm text-muted">
                Orang ini dan tautan relasinya dihapus permanen. Anak-anaknya
                tetap ada, tetapi tidak lagi tersambung ke orang ini.
              </p>
              <ActionForm
                action={deletePersonAction.bind(null, id)}
                submitLabel="Hapus permanen"
                pendingLabel="Menghapus…"
                danger
              >
                <label className="flex items-center gap-3">
                  <input type="checkbox" name="confirm" className="size-5 accent-danger" />
                  <span className="text-sm">Saya yakin ingin menghapus {person.full_name}</span>
                </label>
              </ActionForm>
            </Panel>
          )}
        </section>
      ) : (
        <Notice icon="lock">
          Anda hanya bisa melihat orang ini. Hubungi admin cabangnya untuk perubahan.
        </Notice>
      )}
    </>
  );
}

function InfoRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon name={icon} className="mt-0.5 size-4 text-muted" />
      <div>
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="font-medium">{value}</dd>
      </div>
    </div>
  );
}

function Relation({ title, children }: { title: string; children: React.ReactNode[] }) {
  return (
    <div className="space-y-2.5">
      <h3 className="text-xs font-bold tracking-[0.1em] text-muted uppercase">
        {title}
        {children.length > 0 && ` (${children.length})`}
      </h3>
      {children.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-3 py-3 text-sm text-muted">
          Belum tercatat.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">{children}</div>
      )}
    </div>
  );
}

function Panel({
  icon,
  title,
  danger = false,
  children,
}: {
  icon: IconName;
  title: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      className={`group rounded-2xl border bg-surface shadow-soft ${
        danger ? "border-danger/40" : "border-line"
      }`}
    >
      <summary
        className={`flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 font-medium select-none [&::-webkit-details-marker]:hidden ${
          danger ? "text-danger" : ""
        }`}
      >
        <span
          className={`flex size-8 items-center justify-center rounded-lg ${
            danger ? "bg-danger-soft" : "bg-primary-soft text-primary"
          }`}
        >
          <Icon name={icon} className="size-4" />
        </span>
        <span className="flex-1">{title}</span>
        <Icon name="chevronRight" className="size-4 text-muted transition group-open:rotate-90" />
      </summary>
      <div className="space-y-4 border-t border-line px-4 pt-4 pb-5">{children}</div>
    </details>
  );
}
