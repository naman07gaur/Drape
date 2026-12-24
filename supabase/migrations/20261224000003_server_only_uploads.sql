-- Only the server may write wardrobe objects, after validating and re-encoding
-- them (src/server/services/media.ts uses the secret key for the upload itself,
-- scoped to the verified user's folder). Users keep read (for signing) and delete.
drop policy if exists wardrobe_objects_insert_own on storage.objects;
drop policy if exists wardrobe_objects_update_own on storage.objects;
