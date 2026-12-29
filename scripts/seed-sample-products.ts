import { loadEnvConfig } from "@next/env";
import { eq, inArray, sql } from "drizzle-orm";
import type { db as database } from "../src/db";
import * as S from "../src/db/schema";
import { CATS } from "../src/db/seed-data";
import { SAMPLE_PRODUCTS, EXTRA_CATEGORIES, validateSampleCatalogue } from "../src/db/sample-catalogue";
import { confirmOperation, getDatabaseTarget } from "./operator-prompts";

loadEnvConfig(process.cwd());

type Tx = Parameters<Parameters<typeof database.transaction>[0]>[0];
type CategoryDefinition = { name: string; parentSlug: string | null };

const slugify = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const categoryDefinitions = new Map<string, CategoryDefinition>();
for (const [parentName, parentSlug, children] of CATS) {
  categoryDefinitions.set(parentSlug, { name: parentName, parentSlug: null });
  for (const [name, slug] of children) {
    categoryDefinitions.set(slug, { name, parentSlug });
  }
}
for (const category of EXTRA_CATEGORIES) {
  categoryDefinitions.set(category.slug, {
    name: category.name,
    parentSlug: category.parentSlug,
  });
}

function descriptionFor(product: (typeof SAMPLE_PRODUCTS)[number]) {
  const formattedPrice = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(product.price);
  const specs = Object.entries(product.specs)
    .map(([name, value]) => `${name}: ${value}`)
    .join("; ");

  return [
    `${product.name} is a sample catalogue listing for Stravix Gear.`,
    `Sample catalogue price: LKR ${formattedPrice}.`,
    `Specifications: ${specs}.`,
    "Verify the exact model, local warranty, specifications and selling price before offering this item for sale.",
    "No physical inventory is created by this seed.",
  ].join(" ");
}

async function ensureBrand(
  tx: Tx,
  name: string,
  insertedBrands: Set<string>,
): Promise<string> {
  const brandSlug = slugify(name);
  const [existing] = await tx
    .select({ id: S.brands.id })
    .from(S.brands)
    .where(eq(S.brands.slug, brandSlug))
    .limit(1);
  if (existing) return existing.id;

  const [created] = await tx
    .insert(S.brands)
    .values({
      name,
      slug: brandSlug,
      description: `${name} sample catalogue products; brand details require review.`,
    })
    .onConflictDoNothing({ target: S.brands.slug })
    .returning({ id: S.brands.id });
  if (created) insertedBrands.add(brandSlug);

  const [resolved] = await tx
    .select({ id: S.brands.id })
    .from(S.brands)
    .where(eq(S.brands.slug, brandSlug))
    .limit(1);
  if (!resolved) throw new Error(`Could not resolve brand "${name}" after insertion.`);
  return resolved.id;
}

async function ensureCategory(
  tx: Tx,
  slug: string,
  insertedCategories: Set<string>,
  resolvedCategories: Map<string, string>,
): Promise<string> {
  const cached = resolvedCategories.get(slug);
  if (cached) return cached;

  const definition = categoryDefinitions.get(slug);
  if (!definition) throw new Error(`No category definition exists for "${slug}".`);

  const parentId = definition.parentSlug
    ? await ensureCategory(tx, definition.parentSlug, insertedCategories, resolvedCategories)
    : null;
  const [existing] = await tx
    .select({ id: S.categories.id })
    .from(S.categories)
    .where(eq(S.categories.slug, slug))
    .limit(1);
  if (existing) {
    resolvedCategories.set(slug, existing.id);
    return existing.id;
  }

  const [created] = await tx
    .insert(S.categories)
    .values({
      name: definition.name,
      slug,
      parentId,
      description: "Sample catalogue category. Product details require review before sale.",
    })
    .onConflictDoNothing({ target: S.categories.slug })
    .returning({ id: S.categories.id });
  if (created) insertedCategories.add(slug);

  const [resolved] = await tx
    .select({ id: S.categories.id })
    .from(S.categories)
    .where(eq(S.categories.slug, slug))
    .limit(1);
  if (!resolved) throw new Error(`Could not resolve category "${slug}" after insertion.`);
  resolvedCategories.set(slug, resolved.id);
  return resolved.id;
}

async function main() {
  validateSampleCatalogue();

  const args = new Set(process.argv.slice(2));
  const invalidArgs = [...args].filter((arg) => !["--apply", "--publish"].includes(arg));
  if (invalidArgs.length > 0) {
    throw new Error(`Unknown option(s): ${invalidArgs.join(", ")}`);
  }

  const apply = args.has("--apply");
  const publish = args.has("--publish");
  if (publish && !apply) {
    throw new Error("--publish requires --apply.");
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const databaseUrl = new URL(connectionString);
  const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\/+/, "")) || "postgres";
  const target = getDatabaseTarget(connectionString, databaseName, "public");
  const { db, pool } = await import("../src/db");

  try {
    const existingProducts = await db
      .select({ sku: S.products.sku })
      .from(S.products)
      .where(inArray(S.products.sku, SAMPLE_PRODUCTS.map(({ sku }) => sku)));
    const existingSkus = new Set(existingProducts.map(({ sku }) => sku));
    const pendingCount = SAMPLE_PRODUCTS.length - existingSkus.size;

    console.log(`[catalogue] ${SAMPLE_PRODUCTS.length} curated sample products; ${existingSkus.size} already exist; ${pendingCount} would be added.`);
    console.log(`[catalogue] Database target: ${target.host}:${target.port}/${target.database} (schema ${target.schema}).`);
    console.log(`[catalogue] Product status: ${publish ? "published" : "draft"}; seeded stock: 0.`);

    if (!apply) {
      console.log("[catalogue] Preview only. Use --apply to write after checking the database target.");
      return;
    }

    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      throw new Error("--apply requires an interactive terminal to confirm the database target.");
    }
    await confirmOperation(
      publish ? "ADD PUBLISHED SAMPLE PRODUCTS" : "ADD DRAFT SAMPLE PRODUCTS",
      target,
    );

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(777004)`);

      const insertedBrands = new Set<string>();
      const insertedCategories = new Set<string>();
      const resolvedBrands = new Map<string, string>();
      const resolvedCategories = new Map<string, string>();
      let insertedProducts = 0;
      let skippedProducts = 0;

      for (const product of SAMPLE_PRODUCTS) {
        let brandId = resolvedBrands.get(product.brand);
        if (!brandId) {
          brandId = await ensureBrand(tx, product.brand, insertedBrands);
          resolvedBrands.set(product.brand, brandId);
        }
        const categoryId = await ensureCategory(
          tx,
          product.category,
          insertedCategories,
          resolvedCategories,
        );

        const [created] = await tx
          .insert(S.products)
          .values({
            sku: product.sku,
            name: product.name,
            slug: `${slugify(product.name)}-${product.sku.toLowerCase()}`,
            modelNumber: product.modelNumber,
            description: descriptionFor(product),
            brandId,
            categoryId,
            sellingPrice: String(product.price),
            originalPrice: product.originalPrice === null ? null : String(product.originalPrice),
            warrantyMonths: product.warrantyMonths,
            warrantyTerms: `Sample warranty period: ${product.warrantyMonths} months. Confirm local distributor and manufacturer terms before sale.`,
            status: publish ? "published" : "draft",
            verificationStatus: "needs_review",
            imageStatus: "needs_review",
            verificationUrl: product.verificationUrl,
            isFeatured: product.featured,
            soldCount: 0,
          })
          .onConflictDoNothing({ target: S.products.sku })
          .returning({ id: S.products.id });

        if (!created) {
          skippedProducts++;
          continue;
        }

        await tx.insert(S.productSpecifications).values(
          Object.entries(product.specs).map(([specificationName, specificationValue]) => ({
            productId: created.id,
            specificationName,
            specificationValue,
          })),
        );
        insertedProducts++;
      }

      return {
        insertedProducts,
        skippedProducts,
        insertedBrands: insertedBrands.size,
        insertedCategories: insertedCategories.size,
      };
    });

    console.log(
      `[catalogue] Added ${result.insertedProducts} products, ${result.insertedBrands} brands and ${result.insertedCategories} categories; skipped ${result.skippedProducts} existing products.`,
    );
    console.log("[catalogue] Products have no inventory rows. Add verified physical stock through the admin inventory workflow.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Sample catalogue seeding failed.");
  process.exitCode = 1;
});
