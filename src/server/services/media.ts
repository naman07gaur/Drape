import "server-only";
import sharp from "sharp";
import type { DbClient, UserScope } from "@/server/supabase/types";
import { checkDimensions, sniffImageType, UPLOAD_LIMITS } from "@/domain/image-validation";
import { logError, ServiceError } from "@/server/log";
import { createSupabaseAdminClient } from "@/server/supabase/admin";

export const WARDROBE_BUCKET = "wardrobe";
/** Signed URLs are short-lived; pages re-sign on every render. */
export const SIGNED_URL_TTL_SECONDS = 15 * 60;
/** Unlinked uploads older than this are considered abandoned. */
export const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;

export type ProcessedImage = {
  main: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
  sourceType: string;
};

/**
 * Validate and normalise an uploaded image: sniff real type, fully decode,
 * enforce dimensions, auto-orient, strip ALL metadata (EXIF/GPS/ICC), resize, and
 * re-encode to WebP. Throws ServiceError with a user-safe message on rejection.
 */
export async function processUpload(bytes: Uint8Array): Promise<ProcessedImage> {
  if (bytes.byteLength === 0) throw new ServiceError("validation", "This file is empty.");
  if (bytes.byteLength > UPLOAD_LIMITS.maxBytes)
    throw new ServiceError("validation", "This file is over 10 MB.");
  const sourceType = sniffImageType(bytes);
  if (!sourceType) {
    throw new ServiceError("validation", "Only JPEG, PNG and WebP images are supported.");
  }

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(bytes, {
      limitInputPixels: UPLOAD_LIMITS.maxPixels,
      failOn: "error",
    }).metadata();
  } catch {
    throw new ServiceError(
      "validation",
      "This image couldn't be read. It may be damaged or too large.",
    );
  }
  // EXIF orientations 5-8 swap width and height.
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = rotated ? meta.height : meta.width;
  const height = rotated ? meta.width : meta.height;
  const dims = checkDimensions(width, height);
  if (!dims.ok) throw new ServiceError("validation", dims.message);

  try {
    // sharp drops metadata unless .withMetadata()/.keepMetadata() is called.
    const base = sharp(bytes, {
      limitInputPixels: UPLOAD_LIMITS.maxPixels,
      failOn: "error",
      pages: 1,
    }).rotate();
    const [main, thumb] = await Promise.all([
      base
        .clone()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true }),
      base
        .clone()
        .resize({ width: 600, height: 750, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 76 })
        .toBuffer(),
    ]);
    return { main: main.data, thumb, width: main.info.width, height: main.info.height, sourceType };
  } catch {
    throw new ServiceError(
      "validation",
      "This image couldn't be processed. Try a different photo.",
    );
  }
}

/** Store a processed image in private storage and record it. Returns the asset id. */
export async function storeWardrobeImage(
  { supabase, userId }: UserScope,
  image: ProcessedImage,
  assetType: "wardrobe" | "avatar_reference" = "wardrobe",
): Promise<string> {
  const assetId = crypto.randomUUID();
  // Paths contain only opaque ids: no names, filenames or personal details.
  const storagePath = `${userId}/${assetId}.webp`;
  const thumbPath = `${userId}/${assetId}.thumb.webp`;

  const { error: insertError } = await supabase.from("media_assets").insert({
    id: assetId,
    user_id: userId,
    storage_bucket: WARDROBE_BUCKET,
    storage_path: storagePath,
    thumb_path: thumbPath,
    asset_type: assetType,
    mime_type: "image/webp",
    size_bytes: image.main.byteLength,
    width: image.width,
    height: image.height,
    processing_status: "pending",
  });
  if (insertError) {
    logError("media.insert", insertError);
    throw new ServiceError("storage", "We couldn't save your photo. Please try again.");
  }

  // Users have no storage INSERT policy: only this server path, after validation and
  // re-encoding, writes objects. The path is derived from the verified session user id.
  const bucket = createSupabaseAdminClient().storage.from(WARDROBE_BUCKET);
  const [mainUp, thumbUp] = await Promise.all([
    bucket.upload(storagePath, image.main, {
      contentType: "image/webp",
      upsert: false,
      cacheControl: "3600",
    }),
    bucket.upload(thumbPath, image.thumb, {
      contentType: "image/webp",
      upsert: false,
      cacheControl: "3600",
    }),
  ]);

  if (mainUp.error || thumbUp.error) {
    logError("media.upload", mainUp.error ?? thumbUp.error);
    // Roll back: remove anything that landed, mark the record failed (cleanup removes it later).
    await bucket.remove([storagePath, thumbPath]).catch(() => undefined);
    await supabase
      .from("media_assets")
      .update({ processing_status: "failed", deleted_at: new Date().toISOString() })
      .eq("id", assetId)
      .eq("user_id", userId);
    throw new ServiceError("storage", "Uploading your photo failed. Please try again.");
  }

  const { error: readyError } = await supabase
    .from("media_assets")
    .update({ processing_status: "ready" })
    .eq("id", assetId)
    .eq("user_id", userId);
  if (readyError) {
    logError("media.ready", readyError);
    throw new ServiceError("storage", "We couldn't finish saving your photo. Please try again.");
  }
  return assetId;
}

export type AssetPaths = { id: string; storage_path: string; thumb_path: string | null };

export async function getAssetPaths(
  { supabase, userId }: UserScope,
  assetIds: string[],
): Promise<Map<string, AssetPaths>> {
  const ids = [...new Set(assetIds)];
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase
    .from("media_assets")
    .select("id, storage_path, thumb_path")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .in("id", ids);
  if (error) {
    logError("media.paths", error);
    throw error;
  }
  return new Map(data.map((a) => [a.id, a]));
}

/**
 * Batch-sign storage paths. Only call with paths read from rows the user owns
 * (RLS on storage.objects also enforces this). URLs are never logged.
 */
export async function signPaths(supabase: DbClient, paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const { data, error } = await supabase.storage
    .from(WARDROBE_BUCKET)
    .createSignedUrls(unique, SIGNED_URL_TTL_SECONDS);
  if (error) {
    // Images failing to sign should degrade to placeholders, not break the page.
    logError("media.sign", error, { count: unique.length });
    return new Map();
  }
  const out = new Map<string, string>();
  for (const entry of data)
    if (entry.path && entry.signedUrl && !entry.error) out.set(entry.path, entry.signedUrl);
  return out;
}

export type ImageUrls = { url: string | null; thumbUrl: string | null };

/** Resolve signed main+thumb URLs for a set of asset ids. */
export async function resolveImageUrls(
  scope: UserScope,
  assetIds: (string | null)[],
  { includeMain = false } = {},
) {
  const paths = await getAssetPaths(
    scope,
    assetIds.filter((x): x is string => Boolean(x)),
  );
  const toSign: string[] = [];
  for (const p of paths.values()) {
    if (p.thumb_path) toSign.push(p.thumb_path);
    if (includeMain || !p.thumb_path) toSign.push(p.storage_path);
  }
  const signed = await signPaths(scope.supabase, toSign);
  const out = new Map<string, ImageUrls>();
  for (const [id, p] of paths) {
    const main = signed.get(p.storage_path) ?? null;
    const thumb = (p.thumb_path && signed.get(p.thumb_path)) || main;
    out.set(id, { url: includeMain ? main : null, thumbUrl: thumb ?? null });
  }
  return out;
}

/**
 * Soft-delete an asset, then remove its objects. If storage removal fails the
 * row stays (with deleted_at set) and cleanupMedia() retries later.
 */
export async function deleteAsset(
  { supabase, userId }: UserScope,
  assetId: string,
): Promise<{ removed: boolean }> {
  const { data: asset, error } = await supabase
    .from("media_assets")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", assetId)
    .eq("user_id", userId)
    .select("id, storage_path, thumb_path")
    .maybeSingle();
  if (error) {
    logError("media.softDelete", error);
    return { removed: false };
  }
  if (!asset) return { removed: true };
  return purgeAssets(supabase, [asset]);
}

async function purgeAssets(
  supabase: DbClient,
  assets: AssetPaths[],
): Promise<{ removed: boolean }> {
  if (assets.length === 0) return { removed: true };
  const paths = assets.flatMap((a) =>
    [a.storage_path, a.thumb_path].filter((p): p is string => Boolean(p)),
  );
  const { error: rmError } = await supabase.storage.from(WARDROBE_BUCKET).remove(paths);
  if (rmError) {
    logError("media.storageRemove", rmError, { count: paths.length });
    return { removed: false };
  }
  const { error: delError } = await supabase
    .from("media_assets")
    .delete()
    .in(
      "id",
      assets.map((a) => a.id),
    );
  if (delError) {
    logError("media.rowDelete", delError);
    return { removed: false };
  }
  return { removed: true };
}

/**
 * Retryable cleanup of (a) soft-deleted assets whose storage removal failed and
 * (b) uploads never attached to an item within ORPHAN_AGE_MS. Safe to run
 * repeatedly. With a user-scoped client it only sees that user's rows (RLS);
 * the cleanup script runs it with the admin client across all users.
 */
export async function cleanupMedia(
  supabase: DbClient,
  { userId, now = Date.now(), limit = 200 }: { userId?: string; now?: number; limit?: number } = {},
): Promise<{ purged: number; failed: number }> {
  let query = supabase
    .from("media_assets")
    .select("id, storage_path, thumb_path, deleted_at, created_at")
    .in("asset_type", ["wardrobe", "avatar_reference"])
    .or(`deleted_at.not.is.null,created_at.lt.${new Date(now - ORPHAN_AGE_MS).toISOString()}`)
    .limit(limit);
  if (userId) query = query.eq("user_id", userId);
  const { data: candidates, error } = await query;
  if (error) {
    logError("media.cleanup.list", error);
    return { purged: 0, failed: 0 };
  }
  if (!candidates.length) return { purged: 0, failed: 0 };

  const { data: linked, error: linkErr } = await supabase
    .from("wardrobe_items")
    .select("primary_image_asset_id")
    .in(
      "primary_image_asset_id",
      candidates.map((c) => c.id),
    );
  if (linkErr) {
    logError("media.cleanup.linked", linkErr);
    return { purged: 0, failed: 0 };
  }
  const { data: avatarLinked, error: avatarErr } = await supabase
    .from("avatar_profiles")
    .select("reference_asset_id")
    .in(
      "reference_asset_id",
      candidates.map((c) => c.id),
    );
  if (avatarErr) {
    logError("media.cleanup.avatarLinked", avatarErr);
    return { purged: 0, failed: 0 };
  }
  const linkedIds = new Set([
    ...linked.map((l) => l.primary_image_asset_id),
    ...avatarLinked.map((l) => l.reference_asset_id),
  ]);
  const orphans = candidates.filter((c) => !linkedIds.has(c.id));
  if (!orphans.length) return { purged: 0, failed: 0 };
  const res = await purgeAssets(supabase, orphans);
  return res.removed
    ? { purged: orphans.length, failed: 0 }
    : { purged: 0, failed: orphans.length };
}
