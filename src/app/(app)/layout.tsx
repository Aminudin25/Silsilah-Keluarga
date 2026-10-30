import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { NavItems, NavLinks } from "@/components/nav-links";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-on-primary">
              <Icon name="tree" className="size-[18px]" />
            </span>
            <span className="font-serif text-lg font-semibold tracking-tight">Silsilah</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Navigasi utama">
            {/* usePathname menunggu param dinamis (/orang/[id]); fallback tanpa sorotan */}
            <Suspense fallback={<NavItems pathname={null} variant="top" />}>
              <NavLinks variant="top" />
            </Suspense>
          </nav>
          <form action="/auth/signout" method="post" className="ml-auto">
            <button
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
              title="Keluar"
            >
              <Icon name="logout" className="size-4" />
              <span>Keluar</span>
            </button>
          </form>
        </div>
      </header>

      <div className="flex-1 pb-24 sm:pb-10">{children}</div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
        aria-label="Navigasi utama"
      >
        <Suspense fallback={<NavItems pathname={null} variant="bottom" />}>
          <NavLinks variant="bottom" />
        </Suspense>
      </nav>
    </>
  );
}
