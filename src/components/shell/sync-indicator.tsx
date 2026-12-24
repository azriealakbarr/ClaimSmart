"use client";

import React from "react";
import type { SyncStatus } from "@/lib/data/types";
import { useSandbox } from "@/lib/demo/store";

const SYNC_COPY: Record<SyncStatus, { label: string; title: string }> = {
  live: { label: "Live", title: "Connected to /api/v1/events. Other tabs update this view." },
  connecting: { label: "Connecting", title: "Opening /api/v1/events. Data refreshes once connected." },
  local: { label: "Offline mock", title: "NEXT_PUBLIC_DATA_MODE=mock. Tabs in this browser sync over localStorage." },
};

/** Live-sync state of the sandbox data source, shown next to the sandbox badge. */
export function SyncIndicator() {
  const { syncStatus } = useSandbox();
  const copy = SYNC_COPY[syncStatus];
  return (
    <span className="sync-pill" data-status={syncStatus} title={copy.title}>
      <span className="sync-dot" aria-hidden="true" />
      <span>{copy.label}</span>
      <span className="sr-only">. {copy.title}</span>
    </span>
  );
}
