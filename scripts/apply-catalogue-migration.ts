import "dotenv/config";
import { db } from "../src/db";
import { sql } from "drizzle-orm";

async function main() {
  await db.execute(sql.raw(`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "verification_status" varchar(20) NOT NULL DEFAULT 'needs_review'`));
  await db.execute(sql.raw(`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "image_status" varchar(20) NOT NULL DEFAULT 'needs_review'`));
  await db.execute(sql.raw(`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "verification_url" text`));
  await db.execute(sql.raw(`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "image_source_url" text`));
  await db.execute(sql.raw(`CREATE INDEX IF NOT EXISTS "products_verification_idx" ON "products" ("verification_status", "image_status", "status", "deleted_at")`));
  console.log("[catalogue] Verification migration applied.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
