-- Product image management workflow.
-- Adds per-image verification status, provenance/licence metadata, dedup hashing,
-- a temporary image-candidate store for search results, and a bulk-operation job log.
--
-- Existing product_images rows are already displayed on published pages today, so they are
-- marked 'approved' to avoid regressions. Every image added from now on enters the workflow
-- as 'pending_review' and only becomes visible after an explicit approval.

ALTER TABLE "product_images"
  ADD COLUMN IF NOT EXISTS "status" varchar(20) NOT NULL DEFAULT 'pending_review',
  ADD COLUMN IF NOT EXISTS "prev_status" varchar(20),
  ADD COLUMN IF NOT EXISTS "source" varchar(20) NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS "provider" varchar(40),
  ADD COLUMN IF NOT EXISTS "source_url" text,
  ADD COLUMN IF NOT EXISTS "sha256" varchar(64),
  ADD COLUMN IF NOT EXISTS "width" integer,
  ADD COLUMN IF NOT EXISTS "height" integer,
  ADD COLUMN IF NOT EXISTS "bytes" integer,
  ADD COLUMN IF NOT EXISTS "license" varchar(40),
  ADD COLUMN IF NOT EXISTS "license_url" text,
  ADD COLUMN IF NOT EXISTS "attribution" text,
  ADD COLUMN IF NOT EXISTS "last_error" text,
  ADD COLUMN IF NOT EXISTS "checked_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone NOT NULL DEFAULT now();

-- Rows that existed before this migration are live on published pages: keep them visible.
UPDATE "product_images" SET "status" = 'approved' WHERE "status" = 'pending_review';

CREATE INDEX IF NOT EXISTS "product_images_status_idx"
  ON "product_images" ("status");

-- Same product + same stored bytes = duplicate, rejected at insert time.
CREATE UNIQUE INDEX IF NOT EXISTS "product_images_product_sha_uq"
  ON "product_images" ("product_id", "sha256")
  WHERE "sha256" IS NOT NULL;

-- Temporary search results. These are NEVER used by storefront queries; they expire and are
-- only promoted to product_images after an administrator assigns and approves them.
CREATE TABLE IF NOT EXISTS "image_candidates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "provider" varchar(40) NOT NULL,
  "query" varchar(300) NOT NULL,
  "url" text NOT NULL,
  "thumb_url" text,
  "width" integer,
  "height" integer,
  "title" varchar(500),
  "license" varchar(40),
  "license_url" text,
  "attribution" text,
  "source_page" text,
  "state" varchar(20) NOT NULL DEFAULT 'new',
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "expires_at" timestamp with time zone NOT NULL DEFAULT now() + interval '7 days'
);

CREATE INDEX IF NOT EXISTS "image_candidates_product_idx"
  ON "image_candidates" ("product_id", "state");
CREATE INDEX IF NOT EXISTS "image_candidates_expiry_idx"
  ON "image_candidates" ("expires_at");
CREATE UNIQUE INDEX IF NOT EXISTS "image_candidates_product_url_uq"
  ON "image_candidates" ("product_id", "url");

-- Log of bulk operations (CSV imports, bulk searches, link verification runs).
CREATE TABLE IF NOT EXISTS "image_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "kind" varchar(40) NOT NULL,
  "status" varchar(20) NOT NULL DEFAULT 'running',
  "total" integer NOT NULL DEFAULT 0,
  "succeeded" integer NOT NULL DEFAULT 0,
  "failed" integer NOT NULL DEFAULT 0,
  "created_by" uuid REFERENCES "users"("id"),
  "details" jsonb,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "finished_at" timestamp with time zone
);

CREATE INDEX IF NOT EXISTS "image_jobs_created_idx"
  ON "image_jobs" ("created_at" DESC);
