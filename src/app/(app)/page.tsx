import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import { familyStats } from "@/lib/family";
import { Icon, type IconName } from "@/components/icons";
import { Badge, cardClass, inputClass, NotRegistered, Skeleton } from "@/components/ui";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Admin cabang",
  member: "Anggota",
};

export default function Home() {
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-8 shadow-soft sm:px-10 sm:py-10">
        <TreeOrnament />
        <div className="relative max-w-lg space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            Keluarga Besar
          </p>
          <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Silsilah Keluarga
          </h1>
          <p className="text-muted">
            Menyambung yang jauh, mengingat yang telah tiada, dan mengenalkan
            akar keluarga kepada anak cucu.
          </p>
        </div>
      </section>

      <Suspense fallback={<Skeleton rows={2} />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

// Membaca sesi, jadi harus dibungkus Suspense agar shell halaman tetap bisa
// di-prerender.
async function Dashboard() {
  const viewer = await getViewer();
  if (!viewer?.role) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted">Masuk sebagai {viewer?.email}</p>
        <NotRegistered />
      </div>
    );
  }

  const stats = familyStats(await getFamily());

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <span>Masuk sebagai {viewer.email}</span>
        <Badge tone="green">{ROLE_LABEL[viewer.role] ?? viewer.role}</Badge>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon="users" value={stats.total} label="Orang tercatat" />
        <Stat icon="layers" value={stats.generations} label="Generasi" />
        <Stat icon="sprout" value={stats.living} label="Masih hidup" />
        <Stat icon="help" value={stats.unverified} label="Belum dicek" accent={stats.unverified > 0} />
      </section>

      <form action="/orang" className="relative">
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <input
          name="q"
          placeholder="Cari nama anggota keluarga…"
          aria-label="Cari nama"
          className={`${inputClass} rounded-2xl py-3.5 pl-12 text-base shadow-soft`}
        />
      </form>

      <section className="grid gap-4 sm:grid-cols-2">
        <Shortcut
          href="/pohon"
          icon="tree"
          title="Pohon silsilah"
          text="Telusuri leluhur dan keturunan dari satu orang. Ketuk kartu untuk berpindah."
        />
        <Shortcut
          href="/orang"
          icon="users"
          title="Daftar orang"
          text="Cari nama, buka profil, dan lihat orang tua, pasangan, anak, serta saudara."
        />
      </section>
    </div>
  );
}

function Stat({
  icon,
  value,
  label,
  accent = false,
}: {
  icon: IconName;
  value: number;
  label: string;
  accent?: boolean;
}) {
  return (
    <div className={`${cardClass} p-4`}>
      <Icon name={icon} className={`size-5 ${accent ? "text-gold" : "text-primary"}`} />
      <p className="mt-3 font-serif text-3xl font-semibold tabular-nums">
        {value.toLocaleString("id-ID")}
      </p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

function Shortcut({
  href,
  icon,
  title,
  text,
}: {
  href: string;
  icon: IconName;
  title: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      className={`${cardClass} group flex items-start gap-4 p-5 transition hover:-translate-y-0.5 hover:border-primary/40`}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Icon name={icon} className="size-6" />
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-center gap-1 font-serif text-lg font-semibold">
          {title}
          <Icon name="chevronRight" className="size-4 text-muted transition group-hover:translate-x-0.5" />
        </span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
    </Link>
  );
}

/** Hiasan pohon samar di pojok kanan kartu pembuka. */
function TreeOrnament() {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className="pointer-events-none absolute -right-8 -bottom-10 size-64 text-primary opacity-[0.09] sm:right-4 sm:size-72"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    >
      <path d="M100 190V110M100 140 60 105M100 125l45-40M60 105 35 80M60 105l5-40M145 85l25-20M145 85l-5-40M100 110V55" />
      <circle cx="100" cy="40" r="16" />
      <circle cx="30" cy="70" r="13" />
      <circle cx="65" cy="52" r="12" />
      <circle cx="140" cy="35" r="13" />
      <circle cx="178" cy="58" r="12" />
      <path d="M70 190h60" />
    </svg>
  );
}
