import "server-only";

/**
 * Server-side diagnostics. Logs a scope, an error code/message and optional
 * non-sensitive context. Never pass signed URLs, image bytes, tokens, emails
 * or free-text user content here.
 */
export function logError(
  scope: string,
  error: unknown,
  context?: Record<string, string | number | boolean | null>,
) {
  const e = error as { code?: unknown; message?: unknown; name?: unknown } | null;
  console.error(
    JSON.stringify({
      level: "error",
      scope,
      code: typeof e?.code === "string" ? e.code : undefined,
      message:
        typeof e?.message === "string" ? e.message.slice(0, 300) : String(error).slice(0, 300),
      ...context,
    }),
  );
}

/** Thrown by services for expected, user-facing failures. */
export class ServiceError extends Error {
  constructor(
    public readonly code: "not_found" | "validation" | "conflict" | "storage" | "rate_limited",
    message: string,
    public readonly fieldErrors?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
