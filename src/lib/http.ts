import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string = "API_ERROR",
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function jsonError(
  status: number,
  message: string,
  code = "API_ERROR",
  details?: unknown,
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status },
  );
}

export function handleRouteError(err: unknown) {
  if (err instanceof ApiError) {
    return jsonError(err.status, err.message, err.code, err.details);
  }
  if (err instanceof ZodError) {
    return jsonError(
      400,
      err.issues[0]?.message ?? "Invalid request input",
      "VALIDATION_ERROR",
      err.issues,
    );
  }
  console.error("Unhandled route error:", err);
  return jsonError(500, "Internal server error", "INTERNAL_ERROR");
}
