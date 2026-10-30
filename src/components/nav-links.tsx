"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Beranda", icon: "home" },
  { href: "/pohon", label: "Pohon", icon: "tree" },
  { href: "/orang", label: "Daftar orang", icon: "users" },
];

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Tautan navigasi. `variant="top"` untuk header (layar lebar),
 * `variant="bottom"` untuk bar tab di HP. Tanpa pathname (saat prerender)
 * semua tautan tampil tidak aktif.
 */
export function NavItems({
  pathname,
  variant,
}: {
  pathname: string | null;
  variant: "top" | "bottom";
}) {
  return ITEMS.map((item) => {
    const active = isActive(pathname, item.href);
    if (variant === "top") {
      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={`rounded-full px-3.5 py-2 text-[15px] font-semibold transition ${
            active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {item.label}
        </Link>
      );
    }
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${
          active ? "text-primary" : "text-muted"
        }`}
      >
        <span className={`rounded-full px-4 py-1 ${active ? "bg-primary-soft" : ""}`}>
          <Icon name={item.icon} className="size-5" />
        </span>
        {item.label === "Daftar orang" ? "Orang" : item.label}
      </Link>
    );
  });
}

export function NavLinks({ variant }: { variant: "top" | "bottom" }) {
  return <NavItems pathname={usePathname()} variant={variant} />;
}
