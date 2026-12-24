/**
 * Upload rules, shared by the client (early feedback) and the server (enforcement).
 * The server never trusts the declared MIME type or file extension: it sniffs
 * magic bytes and then fully decodes the image.
 */
export const UPLOAD_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  minDimension: 200,
  maxDimension: 8000,
  maxPixels: 40_000_000,
  acceptedMime: ["image/jpeg", "image/png", "image/webp"] as const,
  acceptAttr: "image/jpeg,image/png,image/webp",
  label: "JPEG, PNG or WebP, up to 10 MB",
};

export type AcceptedImageType = (typeof UPLOAD_LIMITS.acceptedMime)[number];

export function sniffImageType(bytes: Uint8Array): AcceptedImageType | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    b.length >= 12 &&
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export type DimensionCheck = { ok: true } | { ok: false; message: string };

export function checkDimensions(
  width: number | undefined,
  height: number | undefined,
): DimensionCheck {
  if (!width || !height) return { ok: false, message: "We couldn't read this image's size." };
  if (width < UPLOAD_LIMITS.minDimension || height < UPLOAD_LIMITS.minDimension) {
    return {
      ok: false,
      message: `Images must be at least ${UPLOAD_LIMITS.minDimension}px on each side.`,
    };
  }
  if (
    width > UPLOAD_LIMITS.maxDimension ||
    height > UPLOAD_LIMITS.maxDimension ||
    width * height > UPLOAD_LIMITS.maxPixels
  ) {
    return { ok: false, message: "This image is too large. Try a photo under 40 megapixels." };
  }
  return { ok: true };
}

/** Quick client-side pre-check using the browser-declared type (the server re-checks properly). */
export function precheckFile(file: { size: number; type: string }): string | null {
  if (file.size === 0) return "This file is empty.";
  if (file.size > UPLOAD_LIMITS.maxBytes) return "This file is over 10 MB.";
  if (file.type && !(UPLOAD_LIMITS.acceptedMime as readonly string[]).includes(file.type)) {
    return file.type === "image/heic" || file.type === "image/heif"
      ? "HEIC photos aren't supported yet. Export as JPEG and try again."
      : "Only JPEG, PNG and WebP images are supported.";
  }
  return null;
}
