"use client";

import React from "react";
import { CloudOff, Inbox, RotateCcw } from "lucide-react";
import { WorkspaceSkeleton } from "@/components/shell/workspace-skeleton";
import { useSandbox } from "@/lib/demo/store";

const actionStyle = {
  borderRadius: "var(--radius-sm)",
  borderColor: "var(--accent-primary)",
  backgroundColor: "var(--accent-soft)",
  color: "var(--accent-on-soft)",
} as const;

function StateSheet({
  icon,
  title,
  detail,
  role,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
  role?: "alert";
  action: React.ReactNode;
}) {
  return (
    <section className="ws-sheet" role={role} aria-labelledby="workspace-state-heading">
      <div className="ws-empty flex flex-col items-center gap-3">
        {icon}
        <div className="space-y-1">
          <h2 id="workspace-state-heading" className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            {title}
          </h2>
          <p className="text-xs">{detail}</p>
        </div>
        {action}
      </div>
    </section>
  );
}

/** Loading, error, and empty states shared by every workspace view that reads the claim queue. */
export function WorkspaceDataGate({
  loadingLabel,
  children,
}: {
  loadingLabel: string;
  children: React.ReactNode;
}) {
  const { status, loadError, retry, items, mode, resetSandbox, resetPending } = useSandbox();

  if (status === "loading") return <WorkspaceSkeleton label={loadingLabel} />;

  if (status === "error") {
    return (
      <StateSheet
        role="alert"
        icon={<CloudOff className="h-8 w-8" style={{ color: "var(--tier-crit-fg)" }} aria-hidden="true" />}
        title="Claim queue unavailable"
        detail={`${loadError ?? "Unknown error."} Source: ${mode === "api" ? "/api/v1" : "local sandbox"}.`}
        action={
          <button
            type="button"
            onClick={retry}
            className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-4 py-1.5 text-xs font-bold"
            style={actionStyle}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        }
      />
    );
  }

  if (items.length === 0) {
    return (
      <StateSheet
        icon={<Inbox className="h-8 w-8" aria-hidden="true" />}
        title="No claims in the queue"
        detail="The sandbox store holds no claim bundles."
        action={
          <button
            type="button"
            disabled={resetPending}
            onClick={() => void resetSandbox()}
            className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-4 py-1.5 text-xs font-bold"
            style={actionStyle}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {resetPending ? "Restoring seed..." : "Restore golden seed"}
          </button>
        }
      />
    );
  }

  return <>{children}</>;
}
