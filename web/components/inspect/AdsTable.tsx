import type { Ad } from "@/lib/inspect-types";
import { adDurationLabel, bestCtvMediaFile, mediaFileCount } from "@/lib/media";

export function AdsTable({ ads, vastVersion }: { ads: Ad[]; vastVersion: string }) {
  if (ads.length === 0) {
    return <p className="text-sm text-zinc-600">No ads were returned.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-500">
          <tr>
            <th className="px-4 py-3 font-medium">Ad id</th>
            <th className="px-4 py-3 font-medium">VAST version</th>
            <th className="px-4 py-3 font-medium">Duration</th>
            <th className="px-4 py-3 font-medium">Media files</th>
            <th className="px-4 py-3 font-medium">Best CTV media file</th>
          </tr>
        </thead>
        <tbody>
          {ads.map((ad, index) => (
            <tr key={`${ad.id ?? "ad"}-${index}`} className="border-t border-zinc-100">
              <td className="px-4 py-3 font-medium">{ad.id ?? "—"}</td>
              <td className="px-4 py-3">{vastVersion}</td>
              <td className="px-4 py-3">{adDurationLabel(ad)}</td>
              <td className="px-4 py-3">{mediaFileCount(ad)}</td>
              <td className="px-4 py-3">{bestCtvMediaFile(ad)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
