import { NextResponse } from "next/server";
import type { z } from "zod";
import type { ErrorCode } from "@/lib/api/schemas";

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
  INTERNAL: 500,
};

/** Expected failure that maps 1:1 to the `{ success: false, error }` envelope. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>
  ) {
    super(message);
  }
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "body";
    fields[key] ??= issue.message;
  }
  return fields;
}

/** Parses `data` through its response schema, then wraps it in the success envelope. */
export function ok<S extends z.ZodTypeAny>(
  schema: S,
  data: z.input<S>,
  init?: ResponseInit
): NextResponse {
  return NextResponse.json(
    { success: true, data: schema.parse(data), error: null },
    { ...init, headers: { "Cache-Control": "no-store", ...init?.headers } }
  );
}

function fail(error: ApiError): NextResponse {
  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
      },
    },
    { status: STATUS_BY_CODE[error.code], headers: { "Cache-Control": "no-store" } }
  );
}

/** Runs a handler and converts thrown errors into envelopes without leaking internals. */
export async function handle(work: () => Response | Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApiError) return fail(error);
    return fail(new ApiError("INTERNAL", "Unexpected server error."));
  }
}

export async function readJsonBody<S extends z.ZodTypeAny>(
  request: Request,
  schema: S
): Promise<z.output<S>> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON.");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", "Request body failed validation.", fieldErrors(parsed.error));
  }
  return parsed.data;
}

export function readQuery<S extends z.ZodTypeAny>(request: Request, schema: S): z.output<S> {
  const params = Object.fromEntries(
    [...new URL(request.url).searchParams.entries()].filter(([, value]) => value !== "")
  );
  const parsed = schema.safeParse(params);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", "Query parameters failed validation.", fieldErrors(parsed.error));
  }
  return parsed.data;
}
