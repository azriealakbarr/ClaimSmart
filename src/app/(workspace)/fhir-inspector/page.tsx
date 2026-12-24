import type { Metadata } from "next";
import { FhirInspector } from "@/components/fhir/fhir-inspector";
import { workspaceTitle } from "@/lib/nav";

export const metadata: Metadata = { title: workspaceTitle("/fhir-inspector") };

export default function FhirInspectorPage() {
  return <FhirInspector />;
}
