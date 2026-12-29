const milestones = [
  {
    id: "M1",
    title: "Repo scaffold",
    detail: "Monorepo, Docker Compose, CI, and local run commands.",
  },
  {
    id: "M2",
    title: "VAST/VMAP inspector",
    detail: "Fetch tags, follow wrappers, parse ads, and explain failures.",
  },
  {
    id: "M3",
    title: "Inspector UI",
    detail: "Paste a tag, review the wrapper chain, and copy a partner summary.",
  },
  {
    id: "M4",
    title: "Player test bench",
    detail: "Play sample ads and record IMA events by device type.",
  },
  {
    id: "M5",
    title: "SSAI demo",
    detail: "Stitch ad segments into an HLS playlist and validate the result.",
  },
  {
    id: "M6",
    title: "Delivery analytics",
    detail: "Fill rate, quartile funnel, error codes, and latency percentiles.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-6 py-16">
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
        <h2 className="text-lg font-semibold">Current status</h2>
        <p className="mt-2 leading-7 text-zinc-600">
          Milestone 1 is in place: the web app, API, analytics package, and PostgreSQL
          service can be installed, tested, and started together. Inspection, playback,
          and dashboards arrive in later milestones.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Build plan</h2>
        <ol className="flex flex-col gap-3">
          {milestones.map((milestone) => (
            <li
              key={milestone.id}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-3"
            >
              <p className="text-sm font-medium text-zinc-500">{milestone.id}</p>
              <p className="font-medium">{milestone.title}</p>
              <p className="text-sm leading-6 text-zinc-600">{milestone.detail}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
