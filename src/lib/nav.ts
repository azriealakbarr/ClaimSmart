/**
 * Area Application route map. Single source for sidebar labels, the top bar
 * page title, and per-page document titles.
 */
export const WORKSPACE_NAV = [
  { href: "/coder", title: "Casemix Pre-Audit", group: "Hospital · Tier 1" },
  { href: "/auditor", title: "Adjudication Queue", group: "Payer · Tier 2" },
  { href: "/fhir-inspector", title: "FHIR Inspector", group: "Interoperability" },
] as const;

type WorkspaceRoute = (typeof WORKSPACE_NAV)[number];

export type WorkspaceHref = WorkspaceRoute["href"];

export function workspaceTitle(href: WorkspaceHref): string {
  return WORKSPACE_NAV.find((route) => route.href === href)?.title ?? "Workspace";
}

export function workspaceRouteFor(pathname: string): WorkspaceRoute | undefined {
  return WORKSPACE_NAV.find(
    (route) => pathname === route.href || pathname.startsWith(`${route.href}/`)
  );
}
