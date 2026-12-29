import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getOrderDetail } from "@/lib/commerce";
import { COMPANY, lkr, fmtDate, label } from "@/lib/utils";
import { PrintButton } from "@/components/client";

export const metadata = { title: "Invoice" };
export default async function InvoicePage({ params, searchParams }: { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ email?: string }> }) {
  const { orderNumber } = await params; const sp = await searchParams; const s = await getSession();
  const d = await getOrderDetail({ orderNumber: orderNumber.toUpperCase() });
  if (!d) notFound();
  const o = d.order as Record<string, string | null>;
  const ok = (s && (o.user_id === s.id || s.roles.some((r) => r !== "customer"))) || (sp.email && sp.email.toLowerCase() === String(o.customer_email ?? "").toLowerCase());
  if (!ok) notFound();
  return (
    <div className="container-x py-10 max-w-3xl">
      <div className="flex justify-end mb-4"><PrintButton /></div>
      <div className="bg-white text-black border border-line rounded-xl p-8 print-area">
        <div className="flex justify-between border-b pb-4"><div><h1 className="text-2xl font-bold">{COMPANY.name}</h1><p className="text-sm">{COMPANY.address}<br />{COMPANY.phone} · {COMPANY.email}</p></div><div className="text-right text-sm"><p className="text-xl font-bold">INVOICE</p><p className="font-mono">{String(o.order_number)}</p><p>{fmtDate(o.created_at)}</p><p>Payment: {label(String(o.payment_status))}</p></div></div>
        <div className="py-4 text-sm"><p className="font-semibold">Bill to</p><p>{String(o.customer_name)}<br />{String(o.customer_email)} · {String(o.customer_phone)}<br />{o.delivery_method === "home_delivery" ? `${String(o.shipping_address ?? "")}, ${String(o.shipping_city ?? "")}, ${String(o.shipping_district ?? "")}` : `Pickup: ${String(o.pickup_store_name ?? "")}`}</p></div>
        <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Item</th><th>SKU</th><th className="text-right">Qty</th><th className="text-right">Unit</th><th className="text-right">Total</th></tr></thead>
          <tbody>{(d.items as Record<string, string | number>[]).map((i) => <tr key={String(i.id)} className="border-b"><td className="py-2">{i.product_name_snapshot}<br /><span className="text-xs text-gray-500">{i.warranty_months_snapshot} months warranty</span></td><td className="font-mono text-xs">{i.sku_snapshot}</td><td className="text-right">{i.quantity}</td><td className="text-right">{lkr(i.unit_price)}</td><td className="text-right">{lkr(i.line_total)}</td></tr>)}</tbody></table></div>
        <dl className="mt-4 ml-auto w-64 text-sm grid gap-1"><div className="flex justify-between"><dt>Subtotal</dt><dd>{lkr(o.subtotal)}</dd></div><div className="flex justify-between"><dt>Discount</dt><dd>−{lkr(o.discount_total)}</dd></div><div className="flex justify-between"><dt>Delivery</dt><dd>{lkr(o.delivery_fee)}</dd></div><div className="flex justify-between font-bold text-base border-t pt-1"><dt>Total (LKR)</dt><dd>{lkr(o.total_amount)}</dd></div></dl>
        <p className="text-xs text-gray-500 mt-8">Thank you for shopping with {COMPANY.name}. Warranty terms apply per product. This is a computer-generated invoice.</p>
      </div>
    </div>
  );
}
