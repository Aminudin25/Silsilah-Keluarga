import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import { defaultFocus, displayName, lifeSpan, UUID_RE } from "@/lib/family";
import { toTreeData } from "@/lib/tree-data";
import { FamilyTree } from "@/components/family-tree";
import { Notice, NotRegistered, PageHeader } from "@/components/ui";

export default function TreePage({ searchParams }: PageProps<"/pohon">) {
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow="Garis keturunan"
        title="Pohon silsilah"
        description="Leluhur di atas, keturunan di bawah, pasangan di samping."
      />
      <Suspense
        fallback={<div className="h-[min(70vh,720px)] animate-pulse rounded-2xl bg-surface-2" />}
      >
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
  if (!viewer?.role) return <NotRegistered />;

  const family = await getFamily();
  const initialId = defaultFocus(family, {
    requested,
    personId: viewer.personId,
    branchRootId: viewer.branchRootId,
  });

  if (!initialId) {
    return (
      <Notice icon="tree">
        Belum ada orang di silsilah.{" "}
        <Link href="/orang" className="font-medium text-primary underline-offset-2 hover:underline">
          Mulai dari daftar orang
        </Link>
        .
      </Notice>
    );
  }

  const options = family.people.map((p) => ({
    id: p.id,
    label: `${displayName(p)} ${lifeSpan(p)}`.trim(),
  }));

  return <FamilyTree data={toTreeData(family)} options={options} initialId={initialId} />;
}
