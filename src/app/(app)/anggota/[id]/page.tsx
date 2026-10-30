import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getAccount, getFamily, getViewer } from "@/lib/data";
import { displayName, UUID_RE } from "@/lib/family";
import { formatWhen, ROLE_LABEL } from "@/lib/members";
import { ActionForm } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { Badge, BackLink, cardClass, Notice, Skeleton } from "@/components/ui";
import { AccessFields } from "../access-fields";
import { deleteMemberAction, updateMemberAction } from "../actions";

export default function MemberPage({ params }: PageProps<"/anggota/[id]">) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <BackLink href="/anggota">Kelola anggota</BackLink>
      <Suspense fallback={<Skeleton rows={3} />}>
        <Member params={params} />
      </Suspense>
    </main>
  );
}

async function Member({ params }: { params: PageProps<"/anggota/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const viewer = await getViewer();
  if (viewer?.role !== "super_admin") notFound();

  const [{ account, adminReady }, family] = await Promise.all([getAccount(id), getFamily()]);
  if (!account) notFound();
  const isMe = account.id === viewer.userId;
  const person = family.people.find((p) => p.id === account.personId);

  return (
    <>
      <header className={`${cardClass} flex flex-wrap items-center gap-4 p-6`}>
        <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-xl font-bold text-primary uppercase">
          {(account.email ?? "?").slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="truncate text-2xl font-extrabold tracking-tight">
            {account.email ?? "Email tidak tersedia"}
            {isMe && <span className="text-base font-semibold text-muted"> (Anda)</span>}
          </h1>
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
            {account.role ? (
              <Badge tone={account.role === "member" ? "neutral" : "green"}>
                {ROLE_LABEL[account.role]}
              </Badge>
            ) : (
              <Badge tone="gold">belum punya akses</Badge>
            )}
            {person && <span>· {displayName(person)}</span>}
            {account.email && <span>· {formatWhen(account.lastSignIn)}</span>}
          </div>
        </div>
      </header>

      {!account.role && (
        <Notice tone="warning">
          Akun ini bisa masuk, tetapi belum bisa melihat apa pun. Simpan akses di bawah untuk
          membukanya.
        </Notice>
      )}

      <section className={`${cardClass} space-y-4 p-6`}>
        <h2 className="flex items-center gap-2 text-xl font-extrabold">
          <Icon name="lock" className="size-5 text-primary" />
          Akses
        </h2>
        {isMe && (
          <p className="text-sm text-muted">
            Ini akun Anda sendiri: peran super admin tidak bisa Anda turunkan dari sini.
          </p>
        )}
        <ActionForm action={updateMemberAction.bind(null, id)} submitLabel="Simpan akses">
          <AccessFields
            people={family.people}
            role={account.role ?? "member"}
            personId={account.personId}
            branchRootId={account.branchRootId}
          />
        </ActionForm>
      </section>

      {!isMe && adminReady && (
        <section className="space-y-3 rounded-2xl border border-danger/40 bg-surface p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-danger">
            <Icon name="trash" className="size-5" />
            Hapus akun
          </h2>
          <p className="text-sm text-muted">
            Orang ini tidak bisa masuk lagi. Data silsilah yang pernah dia isi tetap ada. Bila
            nanti perlu, emailnya bisa didaftarkan ulang.
          </p>
          <ActionForm
            action={deleteMemberAction.bind(null, id)}
            submitLabel="Hapus akun"
            pendingLabel="Menghapus…"
            danger
          >
            <label className="flex items-center gap-3">
              <input type="checkbox" name="confirm" className="size-5 accent-danger" />
              <span className="text-sm">Saya yakin ingin menghapus akun {account.email}</span>
            </label>
          </ActionForm>
        </section>
      )}
    </>
  );
}
