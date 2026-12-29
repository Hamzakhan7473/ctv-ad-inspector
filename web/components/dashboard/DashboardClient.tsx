"use client";

import dynamic from "next/dynamic";

const DeliveryDashboard = dynamic(
  () =>
    import("@/components/dashboard/DeliveryDashboard").then(
      (module) => module.DeliveryDashboard,
    ),
  {
    ssr: false,
    loading: () => <p className="text-sm text-zinc-500">Loading delivery dashboard…</p>,
  },
);

export function DashboardClient() {
  return <DeliveryDashboard />;
}
