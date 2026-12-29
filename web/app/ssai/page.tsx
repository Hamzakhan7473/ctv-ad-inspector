import { SsaiWorkbench } from "@/components/ssai/SsaiWorkbench";

export default function SsaiPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">SSAI stitch demo</h1>
        <p className="max-w-3xl text-zinc-600">
          Paste HLS media playlists or load the samples. The stitcher inserts the ad pod
          at the nearest segment boundary and wraps it in discontinuity tags so a TV
          player can switch from content to ads and back.
        </p>
      </header>
      <SsaiWorkbench />
    </main>
  );
}
