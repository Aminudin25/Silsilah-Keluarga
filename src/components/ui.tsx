import Link from "next/link";
import { initials } from "@/lib/family";
import type { Person } from "@/lib/types";
import { Icon, type IconName } from "./icons";

// Kelas bersama supaya tombol, isian, dan kartu seragam di semua halaman.
export const cardClass = "rounded-2xl border border-line bg-surface shadow-soft";

export const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60";
export const btnPrimary = `${btnBase} bg-primary text-on-primary hover:bg-primary-hover`;
export const btnSecondary = `${btnBase} border border-line bg-surface text-ink hover:bg-surface-2`;
export const btnDanger = `${btnBase} bg-danger text-white hover:opacity-90`;

const AVATAR_SIZE = {
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-20 text-2xl sm:size-24 sm:text-3xl",
} as const;

/** Lingkaran inisial; warnanya mengikuti jenis kelamin, pudar bila sudah wafat. */
export function Avatar({
  person,
  size = "md",
}: {
  person: Pick<Person, "full_name" | "gender" | "is_living">;
  size?: keyof typeof AVATAR_SIZE;
}) {
  const tone =
    person.gender === "L"
      ? "bg-male text-male-ink"
      : person.gender === "P"
        ? "bg-female text-female-ink"
        : "bg-sand text-sand-ink";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-serif font-semibold ring-1 ring-black/5 ${tone} ${AVATAR_SIZE[size]} ${
        person.is_living ? "" : "opacity-75 saturate-50"
      }`}
    >
      {initials(person.full_name) || "?"}
    </span>
  );
}

const BADGE_TONE = {
  gold: "bg-gold-soft text-gold",
  green: "bg-primary-soft text-primary",
  sand: "bg-sand text-sand-ink",
} as const;

export function Badge({
  tone = "sand",
  title,
  children,
}: {
  tone?: keyof typeof BADGE_TONE;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_TONE[tone]}`}
    >
      {children}
    </span>
  );
}

export function UnverifiedBadge() {
  return (
    <Badge tone="gold" title="Data ini belum dipastikan benar">
      <Icon name="help" className="size-3.5" />
      belum dicek
    </Badge>
  );
}

/** Judul halaman: label kecil di atas, judul serif, dan aksi di kanan. */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 space-y-1">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">{eyebrow}</p>
        )}
        <h1 className="font-serif text-3xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
    >
      <Icon name="arrowLeft" className="size-4" />
      {children}
    </Link>
  );
}

const NOTICE_TONE = {
  warning: "border-gold/30 bg-gold-soft text-ink",
  info: "border-line bg-surface-2 text-ink",
} as const;

export function Notice({
  tone = "info",
  icon = "help",
  children,
}: {
  tone?: keyof typeof NOTICE_TONE;
  icon?: IconName;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${NOTICE_TONE[tone]}`}>
      <Icon name={icon} className={`mt-0.5 size-5 ${tone === "warning" ? "text-gold" : "text-muted"}`} />
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export function NotRegistered() {
  return (
    <Notice tone="warning">
      Akun Anda belum terdaftar di silsilah. Hubungi admin keluarga.
    </Notice>
  );
}

/** Kerangka abu-abu selama data dimuat. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3" aria-label="Memuat">
      <div className="h-24 rounded-2xl bg-surface-2" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 rounded-2xl bg-surface-2" />
      ))}
    </div>
  );
}
