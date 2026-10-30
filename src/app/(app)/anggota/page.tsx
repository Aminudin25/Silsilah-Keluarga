import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getAccounts, getFamily, getViewer, type Account } from "@/lib/data";
import { displayName } from "@/lib/family";
import { formatWhen, ROLE_LABEL } from "@/lib/members";
import { ActionForm } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { Field, inputClass } from "@/components/person-fields";
import { Badge, btnSecondary, cardClass, Notice, PageHeader, Skeleton } from "@/components/ui";
import { AccessFields } from "./access-fields";
import { addMemberAction } from "./actions";

export default function MembersPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow="Super admin"
        title="Kelola anggota"
        description="Siapa saja yang bisa masuk ke situs ini, dan apa yang boleh mereka lakukan."
      />
      <Suspense fallback={<Skeleton rows={4} />}>
        <Members />
      </Suspense>
    </main>
  );
}

async function Members() {
  const viewer = await getViewer();
  if (viewer?.role !== "super_admin") notFound();

  const [{ accounts, adminReady }, family] = await Promise.all([getAccounts(), getFamily()]);
  const nameOf = new Map(family.people.map((p) => [p.id, displayName(p)]));

  return (
    <>
      {!adminReady && (
        <Notice tone="warning">
          <p>
            <strong>Kunci service_role belum dipasang.</strong> Daftar email dan penambahan akun
            butuh <code>SUPABASE_SERVICE_ROLE_KEY</code> di server (lihat README, bagian Deploy).
            Sementara ini hanya akses yang sudah ada yang bisa diubah.
          </p>
        </Notice>
      )}

      <div className="flex flex-wrap items-start gap-6">
        <section className={`${cardClass} min-w-0 flex-[999_1_480px] space-y-4 p-6`}>
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Icon name="userPlus" className="size-5 text-primary" />
              Tambah anggota
            </h2>
            <p className="text-sm text-muted">
              Tidak ada email yang dikirim. Setelah didaftarkan, beritahu orangnya untuk membuka
              situs ini dan masuk dengan emailnya; kode masuk akan dikirim ke email itu.
            </p>
          </div>
          <ActionForm action={addMemberAction} submitLabel="Daftarkan">
            <Field label="Email">
              <input
                name="email"
                type="email"
                required
                autoComplete="off"
                placeholder="nama@contoh.com"
                className={inputClass}
              />
            </Field>
            <AccessFields people={family.people} />
          </ActionForm>
        </section>

        <section className={`${cardClass} min-w-0 flex-[1_1_260px] space-y-3 p-6`}>
          <h2 className="text-lg font-extrabold">Cadangan data</h2>
          <p className="text-sm text-muted">
            Unduh seluruh isi silsilah (orang, relasi, data pribadi, akses) sebagai berkas JSON.
            Simpan di tempat aman; berkas ini berisi data pribadi keluarga. Foto tidak ikut.
          </p>
          <a href="/ekspor" className={`w-full ${btnSecondary}`} download>
            Unduh cadangan (.json)
          </a>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">
          Akun <span className="text-base font-semibold text-muted">({accounts.length})</span>
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {accounts.map((a) => (
            <li key={a.id}>
              <AccountCard account={a} isMe={a.id === viewer.userId} nameOf={nameOf} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function AccountCard({
  account: a,
  isMe,
  nameOf,
}: {
  account: Account;
  isMe: boolean;
  nameOf: Map<string, string>;
}) {
  return (
    <Link
      href={`/anggota/${a.id}`}
      className="group flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-primary/40 hover:bg-surface-2"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary uppercase">
        {(a.email ?? "?").slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block truncate font-bold">
          {a.email ?? <span className="text-muted">email tidak tersedia</span>}
          {isMe && <span className="font-normal text-muted"> (Anda)</span>}
        </span>
        <span className="flex flex-wrap gap-1.5">
          {a.role ? (
            <Badge tone={a.role === "member" ? "neutral" : "green"}>{ROLE_LABEL[a.role]}</Badge>
          ) : (
            <Badge tone="gold">belum punya akses</Badge>
          )}
          {a.branchRootId && <Badge>cabang {nameOf.get(a.branchRootId) ?? "?"}</Badge>}
        </span>
        <span className="block truncate text-xs text-muted">
          {[a.personId ? nameOf.get(a.personId) : null, a.email ? formatWhen(a.lastSignIn) : null]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <Icon name="chevronRight" className="mt-2 size-4 text-muted transition group-hover:translate-x-0.5" />
    </Link>
  );
}
