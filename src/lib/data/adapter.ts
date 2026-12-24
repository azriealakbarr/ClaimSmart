import { createLiveAdapter } from "@/lib/data/live-adapter";
import { createMockAdapter } from "@/lib/data/mock-adapter";
import type { DataMode, SandboxAdapter } from "@/lib/data/types";

/** Build-time switch. Anything other than `mock` uses the `/api/v1` backend. */
const DATA_MODE: DataMode = process.env.NEXT_PUBLIC_DATA_MODE === "mock" ? "mock" : "api";

export function createSandboxAdapter(): SandboxAdapter {
  return DATA_MODE === "mock" ? createMockAdapter() : createLiveAdapter();
}
