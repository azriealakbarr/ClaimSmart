import { AppShell } from "@/components/shell/app-shell";
import { SandboxProvider } from "@/lib/demo/store";

/** Area Application: /coder, /auditor, and /fhir-inspector share one sandbox and shell. */
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <SandboxProvider>
      <AppShell>{children}</AppShell>
    </SandboxProvider>
  );
}
