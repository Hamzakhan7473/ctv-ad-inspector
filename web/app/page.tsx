import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
          Portfolio toolkit
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">CTV Ad Inspector</h1>
        <p className="max-w-2xl text-lg leading-8 text-zinc-600">
          Inspect video ad tags, explain playback failures in plain English, and measure
          delivery on connected TV and streaming apps.
        </p>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Start with a tag</h2>
        <p className="mt-2 leading-7 text-zinc-600">
          The inspector follows wrapper redirects, lists playable media files, and
          writes a short summary a publisher can act on.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/inspect"
            className="inline-flex rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
          >
            Open inspector
          </Link>
          <Link
            href="/player"
            className="inline-flex rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium"
          >
            Open player
          </Link>
          <Link
            href="/ssai"
            className="inline-flex rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium"
          >
            Open SSAI demo
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium"
          >
            Open dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
