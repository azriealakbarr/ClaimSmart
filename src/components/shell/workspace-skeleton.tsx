import React from "react";

/** Loading state shared by workspace pages while the sandbox hydrates. */
export function WorkspaceSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4" aria-busy="true">
      <p className="sr-only" role="status">
        {label}
      </p>
      <div
        className="h-6 w-64 max-w-full animate-pulse"
        style={{ backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-xs)" }}
      />
      <div
        className="h-4 w-96 max-w-full animate-pulse"
        style={{ backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-xs)" }}
      />
      <div className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-12">
        <div
          className="h-96 animate-pulse lg:col-span-7"
          style={{ backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-md)" }}
        />
        <div
          className="h-96 animate-pulse lg:col-span-5"
          style={{ backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-md)" }}
        />
      </div>
    </div>
  );
}
