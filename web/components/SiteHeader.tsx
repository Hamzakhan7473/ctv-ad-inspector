import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-sm font-semibold tracking-tight">
          CTV Ad Inspector
        </Link>
        <nav className="flex items-center gap-4 text-sm text-zinc-600">
          <Link href="/inspect" className="hover:text-zinc-950">
            Inspect
          </Link>
          <Link href="/player" className="hover:text-zinc-950">
            Player
          </Link>
          <Link href="/ssai" className="hover:text-zinc-950">
            SSAI
          </Link>
          <Link href="/dashboard" className="hover:text-zinc-950">
            Dashboard
          </Link>
        </nav>
      </div>
    </header>
  );
}
