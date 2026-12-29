import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "../src/db/index";
import { seedIfEmpty } from "../src/db/seed";

/**
 * Wipes every public table and reloads the full demo dataset.
 * Strictly blocked in production environments and requires --confirm-wipe.
 */
async function reseed() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run destructive reseed in production (NODE_ENV=production).");
  }
  if (!process.argv.includes("--confirm-wipe")) {
    throw new Error("Destructive action blocked. Re-run with --confirm-wipe to truncate all tables.");
  }
  const t = await db.execute(sql`select tablename from pg_tables where schemaname = 'public'`);
  const names = (t.rows as { tablename: string }[]).map((r) => `"${r.tablename}"`);
  if (names.length) {
    console.log(`[reseed] Truncating ${names.length} tables…`);
    await db.execute(sql.raw(`truncate table ${names.join(", ")} restart identity cascade`));
  }
  await seedIfEmpty();
  console.log("[reseed] Complete.");
}

reseed()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
