import type { ApiRole, Session } from "@/lib/api/schemas";

/** Synthetic demo operators behind each `/api/v1` role. Shared by the server and the mock adapter. */
export const SESSION_PROFILES: Record<ApiRole, Session> = {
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
