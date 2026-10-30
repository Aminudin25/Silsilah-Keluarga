import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import { searchPeople } from "@/lib/family";
import { PersonLink } from "@/components/person-link";

export default function PeoplePage({ searchParams }: PageProps<"/orang">) {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Daftar orang</h1>
      <Suspense fallback={<p className="opacity-60">Memuat…</p>}>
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
      <p className="text-amber-700">
        Akun Anda belum terdaftar di silsilah. Hubungi admin keluarga.
      </p>
    );
  }

  const family = await getFamily();
  const results = searchPeople(family.people, q);
  const isSuper = viewer.role === "super_admin";

  return (
    <>
      <form action="/orang" className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Cari nama…"
          className="min-w-0 flex-1 rounded-lg border border-black/20 bg-transparent px-3 py-2 dark:border-white/25"
        />
        <button className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white">
          Cari
        </button>
      </form>

      {family.people.length === 0 ? (
        <div className="space-y-3 rounded-lg border border-dashed border-black/25 p-4 dark:border-white/30">
          <p>Belum ada seorang pun di silsilah.</p>
          {isSuper ? (
            <Link
              href="/orang/baru"
              className="inline-block rounded-lg bg-emerald-700 px-4 py-2.5 font-medium text-white"
            >
              Tambah orang pertama (Mbah)
            </Link>
          ) : (
            <p className="text-sm opacity-70">
              Super admin perlu menambahkan orang pertama terlebih dahulu.
            </p>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm opacity-70">
            {q
              ? `${results.length} dari ${family.people.length} orang cocok dengan “${q}”`
              : `${family.people.length} orang`}
          </p>
          <ul className="space-y-2">
            {results.map((p) => (
              <li key={p.id}>
                <PersonLink person={p} />
              </li>
            ))}
          </ul>
          {results.length === 0 && (
            <p className="opacity-70">Tidak ada nama yang cocok.</p>
          )}
          {isSuper && (
            <Link href="/orang/baru" className="inline-block text-sm underline">
              Tambah orang tanpa relasi
            </Link>
          )}
        </>
      )}
    </>
  );
}
