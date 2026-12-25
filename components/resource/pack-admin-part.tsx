"use client";

import { lazy, Suspense } from "react";
import type { ManagedPack } from "@/components/resource/admin/managed-pack";

// Fetched only when this is shown, which is for admins. A plain import would put it into what every visitor downloads.
const PackAdmin = lazy(() => import("@/components/resource/admin/pack-admin").then((module) => ({ default: module.PackAdmin })));

export function PackAdminPart({ packs }: { packs: ManagedPack[] }) {
  return (
    <Suspense fallback={<p className="wrap py-12 text-muted">Loading the part for admins…</p>}>
      <PackAdmin packs={packs} />
    </Suspense>
  );
}
