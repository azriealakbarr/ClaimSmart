import type { Metadata } from "next";
import { Suspense } from "react";
import { AuditorWorkspace } from "@/components/auditor/auditor-workspace";
import { WorkspaceSkeleton } from "@/components/shell/workspace-skeleton";
import { workspaceTitle } from "@/lib/nav";

export const metadata: Metadata = { title: workspaceTitle("/auditor") };

export default function AuditorPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton label="Loading queue" />}>
      <AuditorWorkspace />
    </Suspense>
  );
}
