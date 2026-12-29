import { PlayerBench } from "@/components/player/PlayerBench";

export default function PlayerPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Player test bench</h1>
        <p className="max-w-3xl text-zinc-600">
          Play a public sample video with a sample ad tag. Pre-roll runs before the
          content, mid-roll waits for a VMAP cue, and post-roll starts after the content
          ends. The log records load, impression, quartiles, skip, complete, and errors.
        </p>
      </header>
      <PlayerBench />
    </main>
  );
}
