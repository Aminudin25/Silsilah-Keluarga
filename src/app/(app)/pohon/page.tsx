import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import {
  defaultFocus,
  displayName,
  generations,
  lifeSpan,
  memorialName,
  relationsOf,
  UUID_RE,
} from "@/lib/family";
import { toTreeData } from "@/lib/tree-data";
import { FamilyTree, type PersonSummary } from "@/components/family-tree";
import { Notice, NotRegistered, PageHeader } from "@/components/ui";

export default function TreePage({ searchParams }: PageProps<"/pohon">) {
  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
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
  if (!viewer?.role) {
    return (
      <>
        <PageHeader title="Pohon silsilah" />
        <NotRegistered />
      </>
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
      <>
        <PageHeader title="Pohon silsilah" />
        <Notice icon="tree">
          Belum ada orang di silsilah.{" "}
          <Link href="/orang" className="font-medium text-primary underline-offset-2 hover:underline">
            Mulai dari daftar orang
          </Link>
          .
        </Notice>
      </>
    );
  }

  const gen = generations(family);
  const people: PersonSummary[] = family.people.map((p) => {
    const rel = relationsOf(family, p.id);
    return {
      id: p.id,
      full_name: p.full_name,
      title: memorialName(p),
      label: `${displayName(p)} ${lifeSpan(p)}`.trim(),
      sub: [
        p.gender === "L" ? "Laki-laki" : p.gender === "P" ? "Perempuan" : null,
        lifeSpan(p) || null,
      ]
        .filter(Boolean)
        .join(" · "),
      is_living: p.is_living,
      photo_url: p.photo_url ?? null,
      gen: gen.get(p.id) ?? 1,
      parents: rel.parents.map((x) => x.full_name).join(" & "),
      spouses: rel.spouses.map((s) => s.person.full_name).join(", "),
      children: rel.children.length,
    };
  });

  return <FamilyTree data={toTreeData(family)} people={people} initialId={initialId} />;
}
