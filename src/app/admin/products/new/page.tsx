import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { brands, categories } from "@/db/schema";
import { PageTitle } from "@/components/common";
import { ProductForm } from "@/components/admin";

export const metadata = { title: "New product" };
export default async function NewProduct() {
  await guard("products_write");
  const [b, c] = await Promise.all([db.select().from(brands).orderBy(brands.name), db.select().from(categories).orderBy(categories.displayOrder)]);
  const ordered = c.filter((x) => !x.parentId).flatMap((p) => [p, ...c.filter((k) => k.parentId === p.id)]);
  return (<div className="max-w-4xl"><PageTitle title="Add product" /><ProductForm brands={b.map((x) => ({ id: x.id, name: x.name }))} categories={ordered.map((x) => ({ id: x.id, name: x.name, parent_id: x.parentId, slug: x.slug }))} init={{ sku: "", barcode: "", name: "", modelNumber: "", description: "", brandId: "", categoryId: "", condition: "new", costPrice: 0, sellingPrice: 0, originalPrice: null, warrantyMonths: 12, warrantyTerms: "", status: "draft", isFeatured: false, verificationStatus: "needs_review", imageStatus: "needs_review", verificationUrl: "", imageSourceUrl: "", images: [], specs: [] }} /></div>);
}
