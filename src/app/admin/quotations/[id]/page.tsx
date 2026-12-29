import { notFound } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { quotations, quotationItems } from "@/db/schema";
import { q } from "@/lib/catalog";
import { PageTitle, StatusBadge } from "@/components/common";
import { QuotationEditor } from "@/components/admin";

export const metadata = { title: "Quotation" };
export default async function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  await guard("quotations"); const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [qt] = await db.select().from(quotations).where(eq(quotations.id, id)); if (!qt) notFound();
  const [items, products] = await Promise.all([db.select().from(quotationItems).where(eq(quotationItems.quotationId, id)), q<{ id: string; name: string; price: number }>(sql`select id, name, selling_price::float as price from products where deleted_at is null and status='published' order by name`)]);
  return (
    <div className="max-w-4xl"><PageTitle title={`Quotation ${qt.quotationNumber}`} right={<StatusBadge status={qt.status} />} />
      <section className="card p-5 grid sm:grid-cols-2 gap-3 text-sm mb-5"><div><p className="label">Customer</p><p>{qt.customerName} {qt.businessName && `· ${qt.businessName}`}</p><p className="text-mute">{qt.customerEmail} · {qt.customerPhone}</p></div><div><p className="label">Delivery location</p><p className="text-mute">{qt.deliveryLocation ?? "—"}</p></div>{qt.requirements && <div className="sm:col-span-2"><p className="label">Requirements</p><p className="text-mute whitespace-pre-line">{qt.requirements}</p></div>}</section>
      <QuotationEditor id={id} status={qt.status} products={products} validUntil={qt.validUntil ? qt.validUntil.toISOString().slice(0, 10) : ""} notes={qt.notes ?? ""} items={items.map((i) => ({ productId: i.productId, description: i.description, quantity: i.quantity, unitPrice: Number(i.unitPrice) }))} />
    </div>
  );
}
