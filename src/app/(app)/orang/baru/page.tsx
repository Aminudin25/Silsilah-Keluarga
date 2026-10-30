import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data";
import { ActionForm } from "@/components/action-form";
import { PersonFields } from "@/components/person-fields";
import { createPersonAction } from "../actions";

export default function NewPersonPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <Link href="/orang" className="text-sm underline opacity-70">
        ← Daftar orang
      </Link>
      <h1 className="text-2xl font-semibold">Tambah orang</h1>
      <Suspense fallback={<p className="opacity-60">Memuat…</p>}>
        <Form />
      </Suspense>
    </main>
  );
}

async function Form() {
  const viewer = await getViewer();
  if (viewer?.role !== "super_admin") redirect("/orang");

  return (
    <>
      <p className="text-sm opacity-70">
        Untuk orang pertama (misalnya Mbah) atau orang yang belum punya relasi.
        Anak dan pasangan ditambahkan dari halaman profil orangnya.
      </p>
      <ActionForm action={createPersonAction} submitLabel="Simpan">
        <PersonFields />
      </ActionForm>
    </>
  );
}
