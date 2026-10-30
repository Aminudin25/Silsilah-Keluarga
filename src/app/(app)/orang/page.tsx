import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import { generations, searchPeople } from "@/lib/family";
import { Icon } from "@/components/icons";
import { PersonLink } from "@/components/person-link";
import {
  btnPrimary,
  inputClass,
  NotRegistered,
  PageHeader,
  Skeleton,
} from "@/components/ui";

export default function PeoplePage({ searchParams }: PageProps<"/orang">) {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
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
  const rawGen = Array.isArray(sp.gen) ? sp.gen[0] : sp.gen;
  const genFilter = rawGen && /^\d{1,2}$/.test(rawGen) ? Number(rawGen) : null;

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
  const gen = generations(family);
  const maxGen = Math.max(0, ...gen.values());
  const results = searchPeople(family.people, q).filter(
    (p) => genFilter === null || gen.get(p.id) === genFilter,
  );
  const isSuper = viewer.role === "super_admin";

  return (
    <>
      <PageHeader
        eyebrow="Anggota keluarga"
        title="Daftar orang"
        description={
          family.people.length > 0
            ? q || genFilter
              ? `${results.length} dari ${family.people.length} orang${q ? ` cocok dengan “${q}”` : ""}${genFilter ? ` di generasi ${genFilter}` : ""}`
              : `${family.people.length} orang tercatat dalam ${maxGen} generasi`
            : undefined
        }
        action={
          isSuper &&
          family.people.length > 0 && (
            <Link href="/orang/baru" className={btnPrimary}>
              <Icon name="plus" className="size-4" />
              Tambah orang
            </Link>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
        <form action="/orang" className="flex min-w-0 flex-[1_1_320px] gap-2">
          {genFilter && <input type="hidden" name="gen" value={genFilter} />}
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
              className={`${inputClass} bg-paper pl-11`}
            />
          </div>
          <button className={btnPrimary}>Cari</button>
        </form>
        {maxGen > 1 && (
          <nav aria-label="Saring generasi" className="flex flex-wrap gap-1.5">
            {[null, ...Array.from({ length: maxGen }, (_, i) => i + 1)].map(
              (g) => {
                const active = g === genFilter;
                const params = new URLSearchParams();
                if (q) params.set("q", q);
                if (g) params.set("gen", String(g));
                const qs = params.toString();
                return (
                  <Link
                    key={g ?? "semua"}
                    href={qs ? `/orang?${qs}` : "/orang"}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-10 items-center rounded-full border px-3.5 text-sm font-semibold transition ${
                      active
                        ? "border-primary bg-primary text-on-primary"
                        : "border-line bg-surface text-ink hover:bg-surface-2"
                    }`}
                  >
                    {g ? `Gen ${g}` : "Semua"}
                  </Link>
                );
              },
            )}
          </nav>
        )}
      </div>

      {family.people.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Icon name="tree" className="size-7" />
          </span>
          <div className="space-y-1">
            <p className="text-xl font-extrabold">Silsilah masih kosong</p>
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
          Tidak ada orang yang cocok.{" "}
          <Link
            href="/orang"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Tampilkan semua
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3">
          {results.map((p) => (
            <li key={p.id}>
              <PersonLink person={p} gen={gen.get(p.id)} large />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
