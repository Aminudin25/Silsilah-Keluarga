import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import { defaultFocus, displayName, lifeSpan, UUID_RE } from "@/lib/family";
import { toTreeData } from "@/lib/tree-data";
import { FamilyTree } from "@/components/family-tree";

export default function TreePage({ searchParams }: PageProps<"/pohon">) {
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">Pohon silsilah</h1>
      <Suspense fallback={<p className="opacity-60">Memuat pohon…</p>}>
        <Tree searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Tree({
  searchParams,
}: {
  searchParams: PageProps<"/pohon">["searchParams"];
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.fokus) ? sp.fokus[0] : sp.fokus;
  const requested = raw && UUID_RE.test(raw) ? raw : null;

  const viewer = await getViewer();
  if (!viewer?.role) {
    return (
      <p className="text-amber-700">
        Akun Anda belum terdaftar di silsilah. Hubungi admin keluarga.
      </p>
    );
  }

  const family = await getFamily();
  const initialId = defaultFocus(family, {
    requested,
    personId: viewer.personId,
    branchRootId: viewer.branchRootId,
  });

  if (!initialId) {
    return (
      <p className="opacity-70">
        Belum ada orang di silsilah.{" "}
        <Link href="/orang" className="underline">
          Mulai dari daftar orang
        </Link>
        .
      </p>
    );
  }

  const options = family.people.map((p) => ({
    id: p.id,
    label: `${displayName(p)} ${lifeSpan(p)}`.trim(),
  }));

  return <FamilyTree data={toTreeData(family)} options={options} initialId={initialId} />;
}
