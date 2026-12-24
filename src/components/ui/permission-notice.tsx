"use client";

import React from "react";
import { LockKeyhole } from "lucide-react";
import { OPERATORS, type OperatorRole } from "@/lib/demo/operators";
import { useSandbox } from "@/lib/demo/store";

/** `403 FORBIDDEN` from the role guard, with a one-click switch to the operator who may act. */
export function PermissionNotice({
  message,
  requiredRole,
  onSwitched,
}: {
  message: string;
  requiredRole: OperatorRole;
  onSwitched: () => void;
}) {
  const { setActiveRole, rolePending } = useSandbox();
  const operator = OPERATORS[requiredRole];

  const handleSwitch = async () => {
    if (await setActiveRole(requiredRole)) onSwitched();
  };

  return (
    <div
      role="alert"
      className="space-y-2.5 p-3.5 text-xs"
      style={{
        borderRadius: "var(--radius-sm)",
        backgroundColor: "var(--tier-crit-bg)",
        color: "var(--tier-crit-fg)",
      }}
    >
      <p className="flex items-start gap-2 font-semibold">
        <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          <span className="font-mono-code">403 FORBIDDEN</span> · {message}
        </span>
      </p>
      <button
        type="button"
        disabled={rolePending}
        onClick={() => void handleSwitch()}
        className="dossier-transition inline-flex min-h-[44px] w-full items-center justify-center border px-3.5 text-xs font-bold"
        style={{
          borderRadius: "var(--radius-sm)",
          borderColor: "var(--accent-primary)",
          backgroundColor: "var(--accent-soft)",
          color: "var(--accent-on-soft)",
        }}
      >
        {rolePending ? "Switching role..." : `Switch to ${operator.role} · ${operator.title}`}
      </button>
    </div>
  );
}
