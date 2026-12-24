import "server-only";
import { getAuth, type AuthContext } from "@/server/auth";
import { logError, ServiceError } from "@/server/log";
import { fail, ok, type ActionResult } from "@/lib/result";

/**
 * Runs a mutation for the verified session user and maps failures to a safe,
 * consistent ActionResult. Intentionally NOT a "use server" module, so this
 * helper is never exposed as a callable endpoint.
 */
export async function runAuthed<T>(
  scope: string,
  fn: (auth: AuthContext) => Promise<T>,
): Promise<ActionResult<T>> {
  const auth = await getAuth();
  if (!auth) return fail("unauthenticated", "Your session has ended. Sign in again to continue.");
  try {
    return ok(await fn(auth));
  } catch (error) {
    if (error instanceof ServiceError) return fail(error.code, error.message, error.fieldErrors);
    logError(scope, error);
    return fail("internal", "Something went wrong on our side. Please try again.");
  }
}
