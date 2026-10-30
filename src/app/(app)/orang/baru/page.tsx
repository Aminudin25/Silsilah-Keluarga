import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data";
import { ActionForm } from "@/components/action-form";
import { PersonFields } from "@/components/person-fields";
import { BackLink, cardClass, PageHeader, Skeleton } from "@/components/ui";
import { createPersonAction } from "../actions";

export default function NewPersonPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <BackLink href="/orang">Daftar orang</BackLink>
      <PageHeader
        eyebrow="Super admin"
        title="Tambah orang"
        description="Untuk orang pertama (misalnya Mbah) atau orang yang belum punya relasi. Anak dan pasangan ditambahkan dari halaman profil orangnya."
      />
      <Suspense fallback={<Skeleton rows={4} />}>
        <Form />
      </Suspense>
    </main>
  );
}

async function Form() {
  const viewer = await getViewer();
  if (viewer?.role !== "super_admin") redirect("/orang");

  return (
    <div className={`${cardClass} p-5 sm:p-6`}>
      <ActionForm action={createPersonAction} submitLabel="Simpan">
        <PersonFields />
      </ActionForm>
    </div>
  );
}
