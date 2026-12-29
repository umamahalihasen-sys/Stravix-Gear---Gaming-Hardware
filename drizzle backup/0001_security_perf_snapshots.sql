-- Idempotent migration: checkout idempotency, historical POS cost snapshots, and performance indexes.
-- Safe to run against existing PostgreSQL databases without data loss.

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "idempotency_key" varchar(120);

CREATE UNIQUE INDEX IF NOT EXISTS "orders_idempotency_key_uq"
  ON "orders" ("idempotency_key");

ALTER TABLE "pos_sale_items"
  ADD COLUMN IF NOT EXISTS "cost_snapshot" numeric(12, 2) NOT NULL DEFAULT '0';

-- Backfill historical POS item cost snapshots from current product cost where unset.
UPDATE "pos_sale_items" psi
SET "cost_snapshot" = p."cost_price"
FROM "products" p
WHERE psi."product_id" = p."id"
  AND psi."cost_snapshot" = 0
  AND p."cost_price" > 0;

CREATE INDEX IF NOT EXISTS "products_status_sold_idx"
  ON "products" ("status", "deleted_at", "sold_count");

CREATE INDEX IF NOT EXISTS "product_images_product_order_idx"
  ON "product_images" ("product_id", "display_order");

CREATE INDEX IF NOT EXISTS "product_reviews_product_status_idx"
  ON "product_reviews" ("product_id", "status");

CREATE INDEX IF NOT EXISTS "orders_status_created_idx"
  ON "orders" ("order_status", "created_at");

CREATE INDEX IF NOT EXISTS "orders_payment_status_idx"
  ON "orders" ("payment_status");

CREATE INDEX IF NOT EXISTS "orders_reservation_exp_idx"
  ON "orders" ("reservation_expires_at");

CREATE INDEX IF NOT EXISTS "support_messages_ticket_idx"
  ON "support_messages" ("ticket_id");

CREATE INDEX IF NOT EXISTS "stock_movements_created_idx"
  ON "stock_movements" ("created_at");
