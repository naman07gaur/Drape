import "server-only";
import type { UserScope } from "@/server/supabase/types";
import type { AvatarMeasurementsInput, Measurement } from "@/domain/schemas";
import { deleteAsset, resolveImageUrls } from "./media";
import { logError, ServiceError } from "@/server/log";

/** Bump when the avatar notice changes; older consent then has to be given again. */
export const AVATAR_CONSENT_VERSION = "2026-12-v1";

export type AvatarProfile = {
  consentVersion: string;
  consentedAt: string;
  unit: "cm" | "in";
  measurements: Record<Measurement, number | null>;
  photo: { assetId: string; url: string | null; thumbUrl: string | null } | null;
  updatedAt: string;
};

const COLUMNS =
  "consent_version, consented_at, measurement_unit, height, chest, waist, hips, inseam, reference_asset_id, updated_at" as const;

export async function getAvatarProfile(scope: UserScope): Promise<AvatarProfile | null> {
  const { data, error } = await scope.supabase
    .from("avatar_profiles")
    .select(COLUMNS)
    .eq("user_id", scope.userId)
    .maybeSingle();
  if (error) {
    logError("avatar.get", error);
    throw error;
  }
  if (!data) return null;
  let photo: AvatarProfile["photo"] = null;
  if (data.reference_asset_id) {
    const urls = await resolveImageUrls(scope, [data.reference_asset_id], { includeMain: true });
    const u = urls.get(data.reference_asset_id);
    photo = {
      assetId: data.reference_asset_id,
      url: u?.url ?? null,
      thumbUrl: u?.thumbUrl ?? null,
    };
  }
  const num = (v: number | null) => (v === null ? null : Number(v));
  return {
    consentVersion: data.consent_version,
    consentedAt: data.consented_at,
    unit: data.measurement_unit === "in" ? "in" : "cm",
    measurements: {
      height: num(data.height),
      chest: num(data.chest),
      waist: num(data.waist),
      hips: num(data.hips),
      inseam: num(data.inseam),
    },
    photo,
    updatedAt: data.updated_at,
  };
}

export async function hasCurrentAvatarConsent(scope: UserScope): Promise<boolean> {
  const { data, error } = await scope.supabase
    .from("avatar_profiles")
    .select("consent_version")
    .eq("user_id", scope.userId)
    .maybeSingle();
  if (error) {
    logError("avatar.consent.check", error);
    throw error;
  }
  return data?.consent_version === AVATAR_CONSENT_VERSION;
}

/** Explicit consent creates (or renews) the avatar profile. */
export async function giveAvatarConsent(scope: UserScope): Promise<void> {
  const { error } = await scope.supabase.from("avatar_profiles").upsert(
    {
      user_id: scope.userId,
      consent_version: AVATAR_CONSENT_VERSION,
      consented_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) {
    logError("avatar.consent", error);
    throw error;
  }
}

export async function updateMeasurements(
  scope: UserScope,
  input: AvatarMeasurementsInput,
): Promise<void> {
  const { data, error } = await scope.supabase
    .from("avatar_profiles")
    .update(input)
    .eq("user_id", scope.userId)
    .select("user_id");
  if (error) {
    logError("avatar.measurements", error);
    throw error;
  }
  if (!data.length)
    throw new ServiceError("validation", "Agree to the avatar notice before adding measurements.");
}

/** Attach a newly uploaded reference photo, deleting the previous one. */
export async function attachReferencePhoto(scope: UserScope, assetId: string): Promise<void> {
  const { data: current, error: readError } = await scope.supabase
    .from("avatar_profiles")
    .select("reference_asset_id, consent_version")
    .eq("user_id", scope.userId)
    .maybeSingle();
  if (readError) {
    logError("avatar.photo.read", readError);
    throw readError;
  }
  if (!current || current.consent_version !== AVATAR_CONSENT_VERSION)
    throw new ServiceError("validation", "Agree to the avatar notice before uploading a photo.");
  const { error } = await scope.supabase
    .from("avatar_profiles")
    .update({ reference_asset_id: assetId })
    .eq("user_id", scope.userId);
  if (error) {
    logError("avatar.photo.attach", error);
    throw error;
  }
  if (current.reference_asset_id && current.reference_asset_id !== assetId)
    await deleteAsset(scope, current.reference_asset_id);
}

export async function removeReferencePhoto(scope: UserScope): Promise<{ removed: boolean }> {
  const { data, error } = await scope.supabase
    .from("avatar_profiles")
    .select("reference_asset_id")
    .eq("user_id", scope.userId)
    .maybeSingle();
  if (error) {
    logError("avatar.photo.remove.read", error);
    throw error;
  }
  if (!data?.reference_asset_id) return { removed: true };
  const { error: updateError } = await scope.supabase
    .from("avatar_profiles")
    .update({ reference_asset_id: null })
    .eq("user_id", scope.userId);
  if (updateError) {
    logError("avatar.photo.remove", updateError);
    throw updateError;
  }
  return deleteAsset(scope, data.reference_asset_id);
}

/** Withdraw consent: deletes the reference photo, measurements and the profile. */
export async function deleteAvatarProfile(scope: UserScope): Promise<{ photoRemoved: boolean }> {
  const { removed } = await removeReferencePhoto(scope);
  const { error } = await scope.supabase
    .from("avatar_profiles")
    .delete()
    .eq("user_id", scope.userId);
  if (error) {
    logError("avatar.delete", error);
    throw error;
  }
  return { photoRemoved: removed };
}
