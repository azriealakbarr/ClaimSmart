import type { Metadata } from "next";
import { Suspense } from "react";
import { CoderWorkspace } from "@/components/coder/coder-workspace";
import { WorkspaceSkeleton } from "@/components/shell/workspace-skeleton";
import { workspaceTitle } from "@/lib/nav";

export const metadata: Metadata = { title: workspaceTitle("/coder") };

export default function CoderPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton label="Loading claim" />}>
      <CoderWorkspace />
    </Suspense>
  );
}
