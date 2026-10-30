import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import { searchPeople } from "@/lib/family";
import { Icon } from "@/components/icons";
import { PersonLink } from "@/components/person-link";
import {
  btnPrimary,
  btnSecondary,
  inputClass,
  NotRegistered,
  PageHeader,
  Skeleton,
} from "@/components/ui";

export default function PeoplePage({ searchParams }: PageProps<"/orang">) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <>
            <PageHeader eyebrow="Anggota keluarga" title="Daftar orang" />
            <Skeleton rows={5} />
          </>
        }
      >
        <PeopleList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PeopleList({
  searchParams,
}: {
  searchParams: PageProps<"/orang">["searchParams"];
}) {
  const sp = await searchParams;
  const rawQ = sp.q;
  const q = (Array.isArray(rawQ) ? rawQ[0] : rawQ)?.slice(0, 100) ?? "";

  const viewer = await getViewer();
  if (!viewer?.role) {
    return (
      <>
        <PageHeader eyebrow="Anggota keluarga" title="Daftar orang" />
        <NotRegistered />
      </>
    );
  }

  const family = await getFamily();
  const results = searchPeople(family.people, q);
  const isSuper = viewer.role === "super_admin";

  return (
    <>
      <PageHeader
        eyebrow="Anggota keluarga"
        title="Daftar orang"
        description={
          family.people.length > 0
            ? q
              ? `${results.length} dari ${family.people.length} orang cocok dengan “${q}”`
              : `${family.people.length} orang tercatat`
            : undefined
        }
        action={
          isSuper &&
          family.people.length > 0 && (
            <Link href="/orang/baru" className={btnSecondary}>
              <Icon name="plus" className="size-4" />
              Tambah orang
            </Link>
          )
        }
      />

      <form action="/orang" className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
          />
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama atau panggilan…"
            aria-label="Cari nama"
            className={`${inputClass} pl-11`}
          />
        </div>
        <button className={btnPrimary}>Cari</button>
      </form>

      {family.people.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Icon name="tree" className="size-7" />
          </span>
          <div className="space-y-1">
            <p className="font-serif text-xl font-semibold">Silsilah masih kosong</p>
            <p className="text-sm text-muted">
              {isSuper
                ? "Mulai dari leluhur tertua yang diketahui, lalu tambahkan anak dan pasangannya."
                : "Super admin perlu menambahkan orang pertama terlebih dahulu."}
            </p>
          </div>
          {isSuper && (
            <Link href="/orang/baru" className={btnPrimary}>
              <Icon name="plus" className="size-4" />
              Tambah orang pertama (Mbah)
            </Link>
          )}
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-muted">
          Tidak ada nama yang cocok.{" "}
          <Link href="/orang" className="font-medium text-primary underline-offset-2 hover:underline">
            Tampilkan semua
          </Link>
        </div>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {results.map((p) => (
            <li key={p.id}>
              <PersonLink person={p} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
