-- Safe catalogue verification metadata migration.
-- Existing data is conservatively marked for review until exact model and image checks are completed.

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "verification_status" varchar(20) NOT NULL DEFAULT 'needs_review';

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "image_status" varchar(20) NOT NULL DEFAULT 'needs_review';

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "verification_url" text;

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "image_source_url" text;

CREATE INDEX IF NOT EXISTS "products_verification_idx"
  ON "products" ("verification_status", "image_status", "status", "deleted_at");
