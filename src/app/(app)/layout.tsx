import Link from "next/link";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-black/10 dark:border-white/15">
        <nav className="mx-auto flex max-w-2xl items-center gap-4 px-6 py-3 text-sm">
          <Link href="/" className="font-semibold">
            Silsilah
          </Link>
          <Link href="/pohon" className="opacity-80 hover:opacity-100">
            Pohon
          </Link>
          <Link href="/orang" className="opacity-80 hover:opacity-100">
            Daftar orang
          </Link>
          <form action="/auth/signout" method="post" className="ml-auto">
            <button className="opacity-70 hover:opacity-100">Keluar</button>
          </form>
        </nav>
      </header>
      {children}
    </>
  );
}
