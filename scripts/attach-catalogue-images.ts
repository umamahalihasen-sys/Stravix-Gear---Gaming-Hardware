import "dotenv/config";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { db } from "../src/db";
import { sql } from "drizzle-orm";

type Manifest = Record<string, string[]>;
type CategoryReps = Record<string, string>;

async function main() {
  const root = join(process.cwd());
  const manifest = JSON.parse(
    readFileSync(join(root, "public", "images", "products", "manifest.json"), "utf8"),
  ) as Manifest;
  const categoryReps = JSON.parse(
    readFileSync(join(root, "public", "images", "products", "category-reps.json"), "utf8"),
  ) as CategoryReps;

  const products = await db.execute(sql`
    select p.id, p.sku, p.name, c.slug as category_slug
    from products p
    left join categories c on c.id = p.category_id
    where p.deleted_at is null
    order by p.sku
  `);

  let attached = 0;
  let missing = 0;

  for (const row of products.rows as { id: string; sku: string; name: string; category_slug: string | null }[]) {
    const representativeSku = row.category_slug ? categoryReps[row.category_slug] : undefined;
    const sourceSku = manifest[row.sku] ? row.sku : representativeSku;
    const sourcePaths = sourceSku ? manifest[sourceSku] : undefined;
    const paths = sourcePaths?.filter((path) => {
      const relativePath = path.replace(/^\//, "").split("/").filter(Boolean);
      return existsSync(join(root, "public", ...relativePath));
    });

    if (!paths?.length) {
      missing++;
      await db.execute(sql`
        update products
        set image_status = 'needs_review',
            image_source_url = null,
            updated_at = now()
        where id = ${row.id}::uuid
      `);
      continue;
    }

    await db.execute(sql`delete from product_images where product_id = ${row.id}::uuid`);
    for (const [displayOrder, imageUrl] of paths.entries()) {
      await db.execute(sql`
        insert into product_images (product_id, image_url, alt_text, display_order, status, source)
        values (${row.id}::uuid, ${imageUrl}, ${row.name}, ${displayOrder}, 'approved', 'legacy')
      `);
    }
    await db.execute(sql`
      update products
      set image_status = 'verified',
          image_source_url = ${paths[0]},
          updated_at = now()
      where id = ${row.id}::uuid
    `);
    attached++;
  }

  console.log(`[catalogue] Attached local catalogue images to ${attached} products.`);
  console.log(`[catalogue] ${missing} products still need a matching image asset.`);
  await db.execute(sql`select 1`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
