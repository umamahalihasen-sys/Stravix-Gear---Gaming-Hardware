import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { quotations, quotationItems } from "@/db/schema";
import { COMPANY, lkr, fmtDate } from "@/lib/utils";
import { PrintButton } from "@/components/client";

export const metadata = { title: "Quotation PDF" };
export default async function PrintQuotation({ params }: { params: Promise<{ id: string }> }) {
  await guard("quotations"); const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [qt] = await db.select().from(quotations).where(eq(quotations.id, id)); if (!qt) notFound();
  const items = await db.select().from(quotationItems).where(eq(quotationItems.quotationId, id));
  return (
    <div className="max-w-3xl mx-auto"><div className="flex justify-end mb-4"><PrintButton label="Print / Save as PDF" /></div>
      <div className="bg-white text-black rounded-xl p-8 print-area">
        <div className="flex justify-between border-b pb-4"><div><h1 className="text-2xl font-bold">{COMPANY.name}</h1><p className="text-sm">{COMPANY.address}<br />{COMPANY.phone} · {COMPANY.email}</p></div><div className="text-right text-sm"><p className="text-xl font-bold">QUOTATION</p><p className="font-mono">{qt.quotationNumber}</p><p>Date: {fmtDate(qt.createdAt)}</p><p>Valid until: {fmtDate(qt.validUntil)}</p></div></div>
        <div className="py-4 text-sm"><p className="font-semibold">Prepared for</p><p>{qt.customerName}{qt.businessName && `, ${qt.businessName}`}<br />{qt.customerEmail} · {qt.customerPhone}<br />{qt.deliveryLocation}</p></div>
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Description</th><th className="text-right">Qty</th><th className="text-right">Unit price</th><th className="text-right">Total</th></tr></thead><tbody>{items.map((i) => <tr key={i.id} className="border-b"><td className="py-2">{i.description}</td><td className="text-right">{i.quantity}</td><td className="text-right">{lkr(i.unitPrice)}</td><td className="text-right">{lkr(i.lineTotal)}</td></tr>)}</tbody></table>
        <p className="text-right text-lg font-bold mt-4">Total: {lkr(qt.totalAmount)}</p>
        {qt.notes && <p className="text-sm mt-6 whitespace-pre-line"><b>Terms & notes:</b><br />{qt.notes}</p>}
        <p className="text-xs text-gray-500 mt-8">Prices in LKR. Subject to stock availability. This quotation is valid until the date shown.</p>
      </div></div>
  );
}
