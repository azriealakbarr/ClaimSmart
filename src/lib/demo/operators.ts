export type OperatorRole = "HC" | "PA";

interface OperatorProfile {
  role: OperatorRole;
  title: string;
  organization: string;
  desk: string;
}

/** Synthetic sandbox operators. HC submits claims; PA records adjudication decisions. */
export const OPERATORS: Record<OperatorRole, OperatorProfile> = {
  HC: {
    role: "HC",
    title: "Hospital Coder",
    organization: "Metro General",
    desk: "Casemix desk",
  },
  PA: {
    role: "PA",
    title: "Payer Verifier",
    organization: "National Health Plan",
    desk: "Prepayment review",
  },
};

export const OPERATOR_ROLES: readonly OperatorRole[] = ["HC", "PA"];

/** Shift context for the Simulated FHIR Sandbox seed snapshot. */
export const SANDBOX_SHIFT = { shift: "Morning Shift", snapshot: "08:50" } as const;

export function isOperatorRole(value: unknown): value is OperatorRole {
  return value === "HC" || value === "PA";
}

/** UI operator code for each `/api/v1` session role. `admin` acts with payer rights. */
const OPERATOR_FOR_API_ROLE: Record<"coder" | "auditor" | "admin", OperatorRole> = {
  coder: "HC",
  auditor: "PA",
  admin: "PA",
};

export const API_ROLE_FOR_OPERATOR: Record<OperatorRole, "coder" | "auditor"> = {
  HC: "coder",
  PA: "auditor",
};

export function operatorForApiRole(role: "coder" | "auditor" | "admin"): OperatorRole {
  return OPERATOR_FOR_API_ROLE[role];
}
