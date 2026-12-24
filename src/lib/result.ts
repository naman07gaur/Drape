/** Consistent, client-safe result shape for server actions and route handlers. */
export type ErrorCode =
  | "unauthenticated"
  | "validation"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "unsupported_media"
  | "payload_too_large"
  | "storage"
  | "internal";

export type ActionError = {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ActionError };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (
  code: ErrorCode,
  message: string,
  fieldErrors?: ActionError["fieldErrors"],
): { ok: false; error: ActionError } => ({ ok: false, error: { code, message, fieldErrors } });
