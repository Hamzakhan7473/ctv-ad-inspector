import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Delivery dashboard</h1>
        <p className="max-w-3xl text-zinc-600">
          Fill rate is the share of requests that loaded a creative. Impression rate is
          the share that fired the impression pixel. Quartiles mark 25%, 50%, and 75% of
          the ad. Latency is the time from the ad request to the first playable
          response.
        </p>
      </header>
      <DashboardClient />
    </main>
  );
}
