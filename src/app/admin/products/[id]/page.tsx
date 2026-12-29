import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { brands, categories, products, productImages, productSpecifications } from "@/db/schema";
import { PageTitle } from "@/components/common";
import { ProductForm } from "@/components/admin";

export const metadata = { title: "Edit product" };
export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await guard("products_write");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p || p.deletedAt) notFound();
  const [b, c, imgs, specs] = await Promise.all([db.select().from(brands).orderBy(brands.name), db.select().from(categories).orderBy(categories.displayOrder), db.select().from(productImages).where(eq(productImages.productId, id)).orderBy(productImages.displayOrder), db.select().from(productSpecifications).where(eq(productSpecifications.productId, id))]);
  const ordered = c.filter((x) => !x.parentId).flatMap((pp) => [pp, ...c.filter((k) => k.parentId === pp.id)]);
  return (<div className="max-w-4xl"><PageTitle title="Edit product" sub={p.sku} /><ProductForm brands={b.map((x) => ({ id: x.id, name: x.name }))} categories={ordered.map((x) => ({ id: x.id, name: x.name, parent_id: x.parentId, slug: x.slug }))}
    init={{ id: p.id, sku: p.sku, barcode: p.barcode ?? "", name: p.name, modelNumber: p.modelNumber ?? "", description: p.description ?? "", brandId: p.brandId ?? "", categoryId: p.categoryId ?? "", condition: p.condition, costPrice: Number(p.costPrice), sellingPrice: Number(p.sellingPrice), originalPrice: p.originalPrice ? Number(p.originalPrice) : null, warrantyMonths: p.warrantyMonths, warrantyTerms: p.warrantyTerms ?? "", status: p.status, isFeatured: p.isFeatured, verificationStatus: p.verificationStatus === "verified" ? "verified" : "needs_review", imageStatus: p.imageStatus === "verified" ? "verified" : "needs_review", verificationUrl: p.verificationUrl ?? "", imageSourceUrl: p.imageSourceUrl ?? "", images: imgs.map((i) => i.imageUrl), specs: specs.map((s) => ({ name: s.specificationName, value: s.specificationValue, unit: s.specificationUnit ?? "" })) }} /></div>);
}
