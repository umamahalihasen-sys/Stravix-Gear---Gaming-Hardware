import "dotenv/config";
import { readdirSync, readFileSync, existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { join, parse } from "node:path";
import { db } from "../src/db";
import { sql } from "drizzle-orm";

/**
 * Attach locally staged product photos to their products.
 *
 * Files live in `ai-staging/` (or --dir=<path>) and are named `<SKU>.<png|jpg|webp|gif>`
 * — one file per product. Each file is pushed through the normal admin upload endpoint,
 * so it is validated (magic bytes, size cap), de-duplicated, stored permanently under
 * `public/uploads/products/`, and made the product's primary image. Existing images are
 * kept as gallery images — nothing is deleted, and only approved images reach the storefront.
 *
 * Usage:  node_modules/.bin/tsx.cmd scripts/attach-local-images.ts [--dry-run] [--dir=PATH]
 *         [--source=upload|manual|ai_generated] [--role=primary|gallery] [--attribution=TEXT]
 * Env:    APP_URL (default http://localhost:3000),
 *         IMAGE_ADMIN_EMAIL / IMAGE_ADMIN_PASSWORD (default: demo administrator)
 */
const BASE = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const EMAIL = process.env.IMAGE_ADMIN_EMAIL || "admin@stravixgear.lk";
const PASSWORD = process.env.IMAGE_ADMIN_PASSWORD || "Admin@12345";

const arg = (name: string, fallback: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;

const SOURCE = arg("source", "upload");
const ROLE = arg("role", "primary") === "gallery" ? "gallery" : "primary";
const ATTRIBUTION = arg("attribution", "");
const DIR = arg("dir", join(process.cwd(), "ai-staging"));

async function login(): Promise<string> {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`login failed (HTTP ${res.status}) — is the server running on ${BASE}?`);
  return (res.headers.get("set-cookie") || "").split(";")[0];
}

async function main() {
  const doneDir = join(DIR, "attached");
  const dryRun = process.argv.includes("--dry-run");

  if (!existsSync(DIR)) {
    console.log(`[local-images] No ${DIR} folder — nothing to attach.`);
    return;
  }
  mkdirSync(doneDir, { recursive: true });

  const files = readdirSync(DIR).filter(
    (f) => /\.(png|jpe?g|webp|gif)$/i.test(f) && statSync(join(DIR, f)).isFile(),
  );
  if (!files.length) {
    console.log(`[local-images] ${DIR} has no image files.`);
    return;
  }

  const products = await db.execute(sql`select id, sku, name from products where deleted_at is null`);
  const bySku = new Map(
    (products.rows as { id: string; sku: string; name: string }[]).map((p) => [p.sku.toUpperCase(), p]),
  );

  if (dryRun) {
    for (const file of files) {
      const product = bySku.get(parse(file).name.toUpperCase());
      console.log(product ? `  DRY   ${file} → ${product.sku} ${product.name}` : `  SKIP  ${file} — no matching SKU`);
    }
    console.log(`[local-images] dry run: ${files.length} file(s) in ${DIR}`);
    return;
  }

  const cookie = await login();
  let attached = 0;
  let skipped = 0;
  let failed = 0;

  for (const file of files) {
    const sku = parse(file).name.toUpperCase();
    const product = bySku.get(sku);
    if (!product) {
      console.log(`  SKIP  ${file} — no product with SKU "${sku}"`);
      skipped++;
      continue;
    }
    try {
      const buf = readFileSync(join(DIR, file));
      const fd = new FormData();
      fd.append("file", new File([new Uint8Array(buf)], file, { type: mimeOf(file) }));
      fd.append("productId", product.id);
      fd.append("role", ROLE);
      fd.append("approve", "true"); // explicit administrator action (running this script)
      fd.append("alt", `${product.name}${SOURCE === "ai_generated" ? " — illustrative product render" : ""}`);

      const res = await fetch(`${BASE}/api/v1/admin/images/upload`, {
        method: "POST",
        headers: { Cookie: cookie, Origin: BASE },
        body: fd,
      });
      const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string; dedup?: boolean };
      if (!res.ok || !body.id) throw new Error(body.error || `HTTP ${res.status}`);

      // Record provenance so the storefront / admin can tell real photos from renders.
      await db.execute(sql`
        update product_images
        set source = ${SOURCE},
            provider = null,
            attribution = ${ATTRIBUTION || null},
            updated_at = now()
        where id = ${body.id}::uuid
      `);

      renameSync(join(DIR, file), join(doneDir, file));
      console.log(`  OK    ${file} → ${product.sku} ${product.name}${body.dedup ? " (already stored)" : ""}`);
      attached++;
    } catch (e) {
      console.log(`  FAIL  ${file} — ${(e as Error).message.slice(0, 160)}`);
      failed++;
    }
  }

  console.log(`[local-images] attached ${attached}, skipped ${skipped}, failed ${failed} (of ${files.length})`);
  await db.execute(sql`select 1`);
  process.exit(failed ? 1 : 0);
}

function mimeOf(file: string): string {
  const ext = parse(file).ext.toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/gif";
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
