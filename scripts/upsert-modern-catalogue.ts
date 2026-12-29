import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/db";
import * as S from "../src/db/schema";

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

type ModernProduct = {
  sku: string;
  name: string;
  modelNumber: string;
  brand: string;
  category: string;
  verificationUrl: string;
  specs: Record<string, string>;
};

const products: ModernProduct[] = [
  { sku: "GPU-50-5090", name: "NVIDIA GeForce RTX 5090", modelNumber: "RTX 5090", brand: "NVIDIA", category: "nvidia-geforce", verificationUrl: "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/", specs: { Memory: "32 GB GDDR7", "Power Connectors": "1x 16-pin", "Power Draw": "575 W", "Recommended PSU": "1000 W", Length: "Manufacturer and add-in-board variant dependent" } },
  { sku: "GPU-50-5080", name: "NVIDIA GeForce RTX 5080", modelNumber: "RTX 5080", brand: "NVIDIA", category: "nvidia-geforce", verificationUrl: "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/", specs: { Memory: "16 GB GDDR7", "Power Connectors": "1x 16-pin", "Power Draw": "360 W", "Recommended PSU": "850 W", Length: "Manufacturer and add-in-board variant dependent" } },
  { sku: "GPU-50-5070TI", name: "NVIDIA GeForce RTX 5070 Ti", modelNumber: "RTX 5070 Ti", brand: "NVIDIA", category: "nvidia-geforce", verificationUrl: "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/", specs: { Memory: "16 GB GDDR7", "Power Connectors": "1x 16-pin", "Power Draw": "300 W", "Recommended PSU": "750 W", Length: "Manufacturer and add-in-board variant dependent" } },
  { sku: "GPU-50-5060TI", name: "NVIDIA GeForce RTX 5060 Ti", modelNumber: "RTX 5060 Ti", brand: "NVIDIA", category: "nvidia-geforce", verificationUrl: "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/", specs: { Memory: "8 GB or 16 GB GDDR7", "Power Connectors": "Variant dependent", "Power Draw": "180 W", "Recommended PSU": "600 W", Length: "Manufacturer and add-in-board variant dependent" } },
  { sku: "GPU-90-9070XT", name: "AMD Radeon RX 9070 XT", modelNumber: "RX 9070 XT", brand: "AMD", category: "amd-radeon", verificationUrl: "https://www.amd.com/en/products/graphics/desktops/radeon.html", specs: { Memory: "16 GB GDDR6", "Power Connectors": "Add-in-board variant dependent", "Recommended PSU": "Manufacturer and add-in-board variant dependent", Length: "Manufacturer and add-in-board variant dependent" } },
  { sku: "GPU-90-9070", name: "AMD Radeon RX 9070", modelNumber: "RX 9070", brand: "AMD", category: "amd-radeon", verificationUrl: "https://www.amd.com/en/products/graphics/desktops/radeon.html", specs: { Memory: "16 GB GDDR6", "Power Connectors": "Add-in-board variant dependent", "Recommended PSU": "Manufacturer and add-in-board variant dependent", Length: "Manufacturer and add-in-board variant dependent" } },
  { sku: "CPU-U9-285K", name: "Intel Core Ultra 9 285K Desktop Processor", modelNumber: "Core Ultra 9 285K", brand: "Intel", category: "intel-core", verificationUrl: "https://www.intel.com/content/www/us/en/products/details/processors/core-ultra.html", specs: { Socket: "LGA1851", "Memory Support": "DDR5", "Base Clock": "3.7 GHz", "Compatible Chipsets": "Intel 800-series" } },
  { sku: "CPU-U7-265K", name: "Intel Core Ultra 7 265K Desktop Processor", modelNumber: "Core Ultra 7 265K", brand: "Intel", category: "intel-core", verificationUrl: "https://www.intel.com/content/www/us/en/products/details/processors/core-ultra.html", specs: { Socket: "LGA1851", "Memory Support": "DDR5", "Base Clock": "3.9 GHz", "Compatible Chipsets": "Intel 800-series" } },
  { sku: "CPU-R9-9950X3D", name: "AMD Ryzen 9 9950X3D", modelNumber: "9950X3D", brand: "AMD", category: "amd-ryzen", verificationUrl: "https://www.amd.com/en/products/processors/desktops/ryzen.html", specs: { Socket: "AM5", "Memory Support": "DDR5", "Compatible Chipsets": "A620, B650, B650E, X670, X670E, X870, X870E" } },
  { sku: "CPU-R7-9800X3D", name: "AMD Ryzen 7 9800X3D", modelNumber: "9800X3D", brand: "AMD", category: "amd-ryzen", verificationUrl: "https://www.amd.com/en/products/processors/desktops/ryzen.html", specs: { Socket: "AM5", "Memory Support": "DDR5", "Compatible Chipsets": "A620, B650, B650E, X670, X670E, X870, X870E" } },
  { sku: "CPU-R9-9900X3D", name: "AMD Ryzen 9 9900X3D", modelNumber: "9900X3D", brand: "AMD", category: "amd-ryzen", verificationUrl: "https://www.amd.com/en/products/processors/desktops/ryzen.html", specs: { Socket: "AM5", "Memory Support": "DDR5", "Compatible Chipsets": "A620, B650, B650E, X670, X670E, X870, X870E" } },
  { sku: "CPU-R5-9600X", name: "AMD Ryzen 5 9600X", modelNumber: "9600X", brand: "AMD", category: "amd-ryzen", verificationUrl: "https://www.amd.com/en/products/processors/desktops/ryzen.html", specs: { Socket: "AM5", "Memory Support": "DDR5", "Compatible Chipsets": "A620, B650, B650E, X670, X670E, X870, X870E" } },
];

async function main() {
  for (const product of products) {
    let [brand] = await db.select().from(S.brands).where(eq(S.brands.name, product.brand));
    if (!brand) {
      [brand] = await db.insert(S.brands).values({
        name: product.brand,
        slug: slug(product.brand),
        logoUrl: product.brand === "NVIDIA" ? "https://www.nvidia.com/favicon.ico" : null,
        description: `${product.brand} products available at Stravix Gear.`,
      }).onConflictDoNothing().returning();
    }
    if (!brand) continue;

    const [category] = await db.select().from(S.categories).where(eq(S.categories.slug, product.category));
    if (!category) continue;

    const [existing] = await db.select({ id: S.products.id }).from(S.products).where(eq(S.products.sku, product.sku));
    if (existing) continue;

    await db.transaction(async (tx) => {
      const [created] = await tx.insert(S.products).values({
        sku: product.sku,
        name: product.name,
        slug: `${slug(product.name)}-${product.sku.toLowerCase()}`,
        modelNumber: product.modelNumber,
        description: "Modern commercially available hardware record. Exact local price, stock, warranty, and model photography require administrator verification before publication.",
        brandId: brand.id,
        categoryId: category.id,
        costPrice: "0",
        sellingPrice: "0",
        warrantyMonths: 0,
        status: "draft",
        verificationStatus: "needs_review",
        imageStatus: "needs_review",
        verificationUrl: product.verificationUrl,
      }).returning({ id: S.products.id });

      for (const [name, value] of Object.entries(product.specs)) {
        await tx.insert(S.productSpecifications).values({
          productId: created.id,
          specificationName: name,
          specificationValue: value,
        });
      }
    });
  }

  await db.execute(sql`update products set verification_status='needs_review', image_status='needs_review' where verification_status is null or verification_status=''`);
  console.log(`[catalogue] Prepared ${products.length} modern draft product records.`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
