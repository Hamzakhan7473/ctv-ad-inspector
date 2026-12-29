import { InspectWorkbench } from "@/components/inspect/InspectWorkbench";

export default function InspectPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">VAST/VMAP inspector</h1>
        <p className="max-w-3xl text-zinc-600">
          Paste a tag URL or raw XML. The inspector follows wrappers, lists playable
          media, and explains failures in plain English.
        </p>
      </header>
      <InspectWorkbench />
    </main>
  );
}
