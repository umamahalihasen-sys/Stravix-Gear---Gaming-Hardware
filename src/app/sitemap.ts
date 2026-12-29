import type { MetadataRoute } from "next";
import { q } from "@/lib/catalog";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const prods = await q<{ slug: string; updated_at: Date }>(sql`select slug, updated_at from products where deleted_at is null and status='published'`);
  const pages = ["", "/products", "/categories", "/brands", "/pc-builder", "/deals", "/about", "/contact", "/faq", "/quotation", "/store-location", "/policies/shipping", "/policies/warranty", "/policies/return", "/policies/refund", "/policies/privacy", "/policies/terms"];
  return [...pages.map((p) => ({ url: base + p })), ...prods.map((p) => ({ url: `${base}/products/${p.slug}`, lastModified: p.updated_at }))];
}
