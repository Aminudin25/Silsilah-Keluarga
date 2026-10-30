import Link from "next/link";
import { Suspense } from "react";
import { getFamily, getViewer } from "@/lib/data";
import {
  familyStats,
  generations,
  needsAttention,
  recentlyAdded,
  relationLine,
} from "@/lib/family";
import { Icon } from "@/components/icons";
import { Avatar, cardClass, NotRegistered, Skeleton } from "@/components/ui";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Admin cabang",
  member: "Anggota",
};

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="h-72 animate-pulse rounded-3xl bg-surface-2" />
            <Skeleton rows={2} />
          </div>
        }
      >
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
      <div className="space-y-4">
        <Hero greeting="Selamat datang" />
        <p className="text-sm text-muted">Masuk sebagai {viewer?.email}</p>
        <NotRegistered />
      </div>
    );
  }

  const family = await getFamily();
  const stats = familyStats(family);
  const gen = generations(family);
  const me = family.people.find((p) => p.id === viewer.personId);
  const myName = me ? (me.nickname ?? me.full_name.split(" ")[0]) : null;
  const recent = recentlyAdded(family, 5);
  const todo = needsAttention(family, 4);

  return (
    <div className="space-y-8">
      <Hero
        greeting={myName ? `Halo, ${myName}.` : "Selamat datang."}
        role={ROLE_LABEL[viewer.role] ?? viewer.role}
      />

      {viewer.role === "super_admin" && (
        <Link
          href="/anggota"
          className={`${cardClass} group flex items-center gap-4 p-5 transition hover:border-primary/40`}
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Icon name="users" className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">Kelola anggota</span>
            <span className="block text-sm text-muted">
              Daftarkan keluarga, atur admin cabang, dan unduh cadangan data.
            </span>
          </span>
          <Icon name="chevronRight" className="size-5 text-muted transition group-hover:translate-x-0.5" />
        </Link>
      )}

      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Anggota tercatat" value={stats.total} />
        <Stat label="Generasi" value={stats.generations} />
        <Stat label="Masih hidup" value={stats.living} />
        <Stat
          label="Belum dicek"
          value={stats.unverified}
          note={stats.unverified > 0 ? "perlu dipastikan" : "semua sudah dicek"}
        />
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <section className={`${cardClass} min-w-0 flex-[999_1_520px] p-6`}>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-extrabold">Baru ditambahkan</h2>
            <Link href="/orang" className="text-sm font-bold text-primary hover:underline">
              Lihat semua
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-muted">Belum ada orang di silsilah.</p>
          ) : (
            <ul>
              {recent.map((p) => (
                <li key={p.id} className="border-t border-line first:border-t-0">
                  <Link
                    href={`/orang/${p.id}`}
                    className="flex items-center gap-3.5 rounded-xl px-1 py-3.5 transition hover:bg-surface-2"
                  >
                    <Avatar person={p} tone={gen.get(p.id) === 1 ? "saffron" : "green"} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{p.full_name}</span>
                      <span className="block truncate text-sm text-muted">
                        {relationLine(family, p.id) || "Belum tersambung ke keluarga"}
                      </span>
                    </span>
                    <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-gold">
                      Generasi {gen.get(p.id) ?? 1}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${cardClass} flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-6`}>
          <h2 className="text-xl font-extrabold">Perlu dilengkapi</h2>
          <p className="text-sm text-muted">Data yang belum dipastikan benar oleh keluarga.</p>
          {todo.length === 0 ? (
            <p className="flex items-center gap-2 rounded-xl bg-primary-soft px-4 py-3 text-sm font-semibold text-primary">
              <Icon name="check" className="size-4" />
              Semua data sudah dicek.
            </p>
          ) : (
            todo.map(({ person, reason }) => (
              <Link
                key={person.id}
                href={`/orang/${person.id}`}
                className="rounded-xl bg-paper px-4 py-3 transition hover:bg-surface-2"
              >
                <span className="block font-bold">{person.full_name}</span>
                <span className="block text-sm text-gold">{reason}</span>
              </Link>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

function Hero({ greeting, role }: { greeting: string; role?: string }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-10 rounded-3xl bg-deep px-6 py-10 text-on-deep sm:px-12 sm:py-12">
      <div className="flex max-w-xl flex-[1_1_420px] flex-col gap-4">
        <p className="text-[13px] font-bold tracking-[0.12em] text-saffron uppercase">
          Silsilah Keluarga Besar
        </p>
        <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight sm:text-[44px]">
          {greeting} Mari jaga cerita keluarga kita.
        </h1>
        {role && (
          <p className="text-[17px] text-on-deep-muted">
            Anda masuk sebagai <strong className="text-on-deep">{role}</strong>. Telusuri pohon,
            buka profil, dan lengkapi data antar generasi.
          </p>
        )}
        <form action="/orang" className="mt-2 flex flex-wrap gap-2.5">
          <label htmlFor="cari-beranda" className="sr-only">
            Cari nama
          </label>
          <input
            id="cari-beranda"
            name="q"
            type="search"
            placeholder="Cari nama anggota keluarga…"
            className="min-w-0 flex-[1_1_240px] rounded-2xl border-0 bg-white px-4.5 py-3.5 text-base text-[#17201c] placeholder:text-[#5b6660] focus:ring-2 focus:ring-saffron focus:outline-none"
          />
          <button className="rounded-2xl bg-saffron px-6 py-3.5 font-bold text-on-saffron transition hover:brightness-105">
            Cari
          </button>
        </form>
      </div>
      <TreeOrnament />
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className={`${cardClass} flex flex-col gap-1.5 p-5`}>
      <span className="text-sm font-semibold text-muted">{label}</span>
      <span className="text-4xl font-extrabold tracking-tight tabular-nums">
        {value.toLocaleString("id-ID")}
      </span>
      {note && <span className="text-[13px] text-muted">{note}</span>}
    </div>
  );
}

/** Hiasan tiga generasi di kartu pembuka (dekorasi, bukan data). */
function TreeOrnament() {
  const dot = "flex items-center justify-center rounded-full";
  return (
    <div aria-hidden="true" className="hidden flex-[0_1_320px] flex-col items-center md:flex">
      <div className="flex gap-2">
        <span className={`${dot} size-14 bg-saffron`} />
        <span className={`${dot} size-14 bg-saffron`} />
      </div>
      <span className="h-6 w-0.5 bg-[#4c7d69]" />
      <span className="h-6 w-56 rounded-t-xl border-2 border-b-0 border-[#4c7d69]" />
      <div className="flex gap-8">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`${dot} size-12 border-2 border-[#6fa58d] bg-[#2b6b53]`} />
        ))}
      </div>
      <span className="-ml-20 h-6 w-0.5 bg-[#4c7d69]" />
      <div className="-ml-20 flex gap-2.5">
        <span className={`${dot} size-9 border-2 border-dashed border-[#6fa58d]`} />
        <span className={`${dot} size-9 bg-white`} />
        <span className={`${dot} size-9 border-2 border-dashed border-[#6fa58d]`} />
      </div>
    </div>
  );
}
