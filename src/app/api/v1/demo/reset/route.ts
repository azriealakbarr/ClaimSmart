import { ResetDataSchema } from "@/lib/api/schemas";
import { resetToGoldenSeed } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST() {
  return handle(() => ok(ResetDataSchema, resetToGoldenSeed()));
}
