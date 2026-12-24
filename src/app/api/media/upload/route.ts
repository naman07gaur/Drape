import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/server/auth";
import {
  cleanupMedia,
  processUpload,
  resolveImageUrls,
  storeWardrobeImage,
} from "@/server/services/media";
import { rateLimit } from "@/server/rate-limit";
import { attachReferencePhoto, hasCurrentAvatarConsent } from "@/server/services/avatar";
import { deleteAsset } from "@/server/services/media";
import { logError, ServiceError } from "@/server/log";
import { UPLOAD_LIMITS } from "@/domain/image-validation";
import { fail, ok, type ActionResult } from "@/lib/result";

export const runtime = "nodejs";

type UploadResult = ActionResult<{ assetId: string; previewUrl: string | null }>;

const json = (body: UploadResult, status: number) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/**
 * POST multipart/form-data { file } → private, normalised image.
 * ?kind=avatar_reference stores an avatar reference photo instead (requires avatar consent).
 */
export async function POST(request: NextRequest) {
  // CSRF: only accept same-origin requests.
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) {
    return json(fail("validation", "Cross-site uploads are not allowed."), 403);
  }

  const auth = await getAuth();
  if (!auth)
    return json(fail("unauthenticated", "Your session has ended. Sign in again to upload."), 401);

  const limit = rateLimit(`upload:${auth.userId}`, 30, 10 * 60 * 1000);
  if (!limit.ok) {
    return json(
      fail("rate_limited", `Too many uploads. Try again in ${limit.retryAfterSec} seconds.`),
      429,
    );
  }

  const kind =
    request.nextUrl.searchParams.get("kind") === "avatar_reference"
      ? "avatar_reference"
      : "wardrobe";
  if (kind === "avatar_reference" && !(await hasCurrentAvatarConsent(auth).catch(() => false))) {
    return json(
      fail("validation", "Agree to the avatar notice before uploading a reference photo."),
      403,
    );
  }

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > UPLOAD_LIMITS.maxBytes + 64 * 1024) {
    return json(fail("payload_too_large", "This file is over 10 MB."), 413);
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return json(fail("validation", "We couldn't read that upload. Please try again."), 400);
  }
  if (!(file instanceof File)) return json(fail("validation", "Choose an image to upload."), 400);
  if (file.size > UPLOAD_LIMITS.maxBytes)
    return json(fail("payload_too_large", "This file is over 10 MB."), 413);

  try {
    const processed = await processUpload(new Uint8Array(await file.arrayBuffer()));
    const assetId = await storeWardrobeImage(auth, processed, kind);
    if (kind === "avatar_reference") {
      try {
        await attachReferencePhoto(auth, assetId);
      } catch (error) {
        await deleteAsset(auth, assetId).catch(() => undefined);
        throw error;
      }
    }
    const urls = await resolveImageUrls(auth, [assetId]);
    // Opportunistic, retry-safe cleanup of this user's abandoned uploads.
    void cleanupMedia(auth.supabase, { userId: auth.userId, limit: 20 }).catch(() => undefined);
    return json(ok({ assetId, previewUrl: urls.get(assetId)?.thumbUrl ?? null }), 201);
  } catch (error) {
    if (error instanceof ServiceError) {
      const status = error.code === "validation" ? 415 : 502;
      return json(
        fail(error.code === "validation" ? "unsupported_media" : error.code, error.message),
        status,
      );
    }
    logError("upload", error);
    return json(fail("internal", "Something went wrong while uploading. Please try again."), 500);
  }
}
