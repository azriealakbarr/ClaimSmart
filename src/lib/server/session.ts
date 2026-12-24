import type { NextResponse } from "next/server";
import { ApiRoleSchema, type ApiRole, type Session } from "@/lib/api/schemas";
import { ApiError } from "@/lib/server/http";

const ROLE_COOKIE = "claimsmart_role";
const ROLE_HEADER = "x-demo-role";

/** Least-privileged role for visitors who have not picked an operator yet. */
const DEFAULT_ROLE: ApiRole = "coder";

const SESSION_PROFILES: Record<ApiRole, Session> = {
  coder: {
    actorName: "HC · Hospital Coder",
    role: "coder",
    facilityId: "FAC-METRO-01",
    facilityName: "Metro General Hospital",
  },
  auditor: {
    actorName: "PA · Payer Verifier",
    role: "auditor",
    facilityId: "PAYER-NHP",
    facilityName: "National Health Plan",
  },
  admin: {
    actorName: "Sandbox Administrator",
    role: "admin",
    facilityId: "SANDBOX",
    facilityName: "Simulated FHIR Sandbox",
  },
};

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/**
 * Active demo role: the httpOnly session cookie wins, the `X-Demo-Role` header is the
 * fallback for scripted clients and tests. An unknown value is rejected with 401.
 */
export function resolveSession(request: Request): Session {
  const raw = readCookie(request, ROLE_COOKIE) ?? request.headers.get(ROLE_HEADER);
  if (raw === null) return SESSION_PROFILES[DEFAULT_ROLE];
  const parsed = ApiRoleSchema.safeParse(raw.trim().toLowerCase());
  if (!parsed.success) {
    throw new ApiError("UNAUTHORIZED", "Unknown demo role. Use coder, auditor, or admin.");
  }
  return SESSION_PROFILES[parsed.data];
}

export function sessionFor(role: ApiRole): Session {
  return SESSION_PROFILES[role];
}

export function requireRole(
  request: Request,
  allowed: readonly ApiRole[],
  forbiddenMessage: string
): Session {
  const session = resolveSession(request);
  if (!allowed.includes(session.role)) {
    throw new ApiError("FORBIDDEN", forbiddenMessage);
  }
  return session;
}

export function setRoleCookie(response: NextResponse, request: Request, role: ApiRole): void {
  response.cookies.set(ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}
