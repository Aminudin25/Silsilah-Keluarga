import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { canEditPerson, getFamily, getPrivate, getViewer } from "@/lib/data";
import { displayName, lifeSpan, relationsOf, UUID_RE } from "@/lib/family";
import type { MarriageStatus, Person } from "@/lib/types";
import { ActionForm } from "@/components/action-form";
import { Icon, type IconName } from "@/components/icons";
import { Field, inputClass, PersonFields } from "@/components/person-fields";
import { PersonLink } from "@/components/person-link";
import {
  Avatar,
  BackLink,
  Badge,
  btnSecondary,
  cardClass,
  Notice,
  Skeleton,
  UnverifiedBadge,
} from "@/components/ui";
import {
  addChildAction,
  addSpouseAction,
  deletePersonAction,
  updatePersonAction,
} from "../actions";

export default function ProfilePage({ params }: PageProps<"/orang/[id]">) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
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

  return (
    <>
      <header className={`${cardClass} relative overflow-hidden p-6 sm:p-8`}>
        <div className="absolute inset-x-0 top-0 h-20 bg-linear-to-b from-gold-soft/70 to-transparent" />
        <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:items-end sm:text-left">
          <Avatar person={person} size="lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight">
                {person.full_name}
              </h1>
              {person.nickname && (
                <p className="text-muted">
                  Dipanggil <span className="font-medium text-ink">{person.nickname}</span>
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {person.gender && (
                <Badge>{person.gender === "L" ? "Laki-laki" : "Perempuan"}</Badge>
              )}
              <Badge tone={person.is_living ? "green" : "sand"}>
                {person.is_living ? "Masih hidup" : "Sudah wafat"}
              </Badge>
              {span && <Badge>{span}</Badge>}
              {!person.verified && <UnverifiedBadge />}
            </div>
          </div>
          <Link href={`/pohon?fokus=${person.id}`} className={`${btnSecondary} shrink-0`}>
            <Icon name="tree" className="size-4" />
            Lihat di pohon
          </Link>
        </div>
      </header>

      {(priv?.birth_date || priv?.city || priv?.phone || person.bio) && (
        <section className="grid gap-4 sm:grid-cols-2">
          {(priv?.birth_date || priv?.city || priv?.phone) && (
            <div className={`${cardClass} space-y-3 p-5`}>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-gold">
                <Icon name="lock" className="size-3.5" />
                Data pribadi
              </h2>
              <dl className="space-y-2.5 text-sm">
                {priv.birth_date && (
                  <InfoRow icon="calendar" label="Tanggal lahir" value={formatDate(priv.birth_date)} />
                )}
                {priv.city && <InfoRow icon="mapPin" label="Kota / alamat" value={priv.city} />}
                {priv.phone && <InfoRow icon="phone" label="Kontak" value={priv.phone} />}
              </dl>
            </div>
          )}
          {person.bio && (
            <div className={`${cardClass} space-y-3 p-5`}>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-gold">
                <Icon name="book" className="size-3.5" />
                Catatan
              </h2>
              <p className="whitespace-pre-line font-serif leading-relaxed">{person.bio}</p>
            </div>
          )}
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <Relation icon="users" title="Orang tua" count={rel.parents.length}>
          {rel.parents.map((p) => (
            <PersonLink key={p.id} person={p} />
          ))}
        </Relation>

        <Relation icon="heart" title="Pasangan" count={rel.spouses.length}>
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

        <Relation icon="sprout" title="Anak" count={rel.children.length}>
          {rel.children.map((p) => (
            <PersonLink key={p.id} person={p} />
          ))}
        </Relation>

        <Relation icon="users" title="Saudara" count={rel.siblings.length}>
          {rel.siblings.map((p) => (
            <PersonLink key={p.id} person={p} />
          ))}
        </Relation>
      </section>

      {canEdit ? (
        <section className="space-y-3 pt-2">
          <div>
            <h2 className="font-serif text-xl font-semibold">Kelola data</h2>
            <p className="text-sm text-muted">Tambah keluarga atau perbaiki data {displayName(person)}.</p>
          </div>

          <Panel icon="userPlus" title="Tambah anak">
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

function Relation({
  icon,
  title,
  count,
  children,
}: {
  icon: IconName;
  title: string;
  count: number;
  children: React.ReactNode[];
}) {
  return (
    <div className={`${cardClass} space-y-3 p-4`}>
      <h2 className="flex items-center gap-2 font-semibold">
        <Icon name={icon} className="size-4 text-primary" />
        {title}
        {count > 0 && <span className="text-sm font-normal text-muted">({count})</span>}
      </h2>
      {children.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-3 py-3 text-sm text-muted">
          Belum tercatat.
        </p>
      ) : (
        <div className="space-y-2">{children}</div>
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
