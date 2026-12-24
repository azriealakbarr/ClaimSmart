import type { Metadata } from "next";
import { Suspense } from "react";
import { CoderWorkspace } from "@/components/coder/coder-workspace";
import { WorkspaceSkeleton } from "@/components/shell/workspace-skeleton";
import { WorkspaceDataGate } from "@/components/shell/workspace-states";
import { workspaceTitle } from "@/lib/nav";

export const metadata: Metadata = { title: workspaceTitle("/coder") };

export default function CoderPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton label="Loading claim" />}>
      <WorkspaceDataGate loadingLabel="Loading claim">
        <CoderWorkspace />
      </WorkspaceDataGate>
    </Suspense>
  );
}
