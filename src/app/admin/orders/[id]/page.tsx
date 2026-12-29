import Link from "next/link";
import { notFound } from "next/navigation";
import { guard } from "@/lib/admin-guard";
import { getOrderDetail } from "@/lib/commerce";
import { canAccess, lkr, fmtDate, label } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { OrderActions } from "@/components/admin";

export const metadata = { title: "Order" };
export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const s = await guard("orders"); const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await getOrderDetail({ id }); if (!d) notFound();
  const o = d.order as Record<string, string | null>;
  const payment = d.payment as Record<string, string | number | Date | null> | null;
  const shipment = d.shipment as Record<string, string | number | Date | null> | null;
  return (
    <div>
      <PageTitle title={`Order ${String(o.order_number)}`} sub={`Placed ${fmtDate(o.created_at, true)} · ${label(String(o.order_source ?? ""))}`} right={<Link className="btn btn-ghost" href={`/invoice/${String(o.order_number)}`}>Print invoice</Link>} />
      <div className="grid xl:grid-cols-[1fr_380px] gap-5 items-start">
        <div className="grid gap-5">
          <section className="card p-5 grid sm:grid-cols-2 gap-4 text-sm"><div><p className="label">Customer</p><p>{String(o.customer_name)}</p><p className="text-mute">{String(o.customer_email)}<br />{String(o.customer_phone)}</p></div>
            <div><p className="label">{o.delivery_method === "home_delivery" ? "Delivery address" : "Pickup"}</p>{o.delivery_method === "home_delivery" ? <p className="text-mute">{String(o.shipping_address ?? "")}<br />{String(o.shipping_city ?? "")}, {String(o.shipping_district ?? "")} {String(o.shipping_postal_code ?? "")}{o.delivery_instructions && <><br /><i>{String(o.delivery_instructions)}</i></>}</p> : <p className="text-mute">{String(o.pickup_store_name ?? "")}<br />Reference <span className="mono text-accent">{String(o.pickup_reference ?? "")}</span></p>}</div>
            <div><p className="label">Status</p><StatusBadge status={String(o.order_status)} /> <span className="text-xs text-mute ml-2">stock: {String(o.stock_state)}</span></div><div><p className="label">Payment</p><StatusBadge status={String(o.payment_status)} /> <span className="text-xs text-mute ml-1">{label(String(o.payment_method))}</span>{payment?.gateway_reference && <p className="mono text-xs text-mute mt-1">Ref {String(payment.gateway_reference)}</p>}</div></section>
          <section className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Item</th><th className="th text-right">Qty</th><th className="th text-right">Unit</th><th className="th text-right">Total</th></tr></thead><tbody>{(d.items as Record<string, string | number>[]).map((i) => <tr key={String(i.id)}><td className="td">{i.product_name_snapshot}<p className="mono text-[11px] text-mute">{i.sku_snapshot}</p></td><td className="td text-right mono">{i.quantity}</td><td className="td text-right mono">{lkr(i.unit_price)}</td><td className="td text-right mono">{lkr(i.line_total)}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan={3} className="td text-right text-mute">Subtotal</td><td className="td text-right mono">{lkr(o.subtotal)}</td></tr>{Number(o.discount_total) > 0 && <tr><td colSpan={3} className="td text-right text-mute">Discount {String(o.coupon_code ?? "")}</td><td className="td text-right mono">−{lkr(o.discount_total)}</td></tr>}<tr><td colSpan={3} className="td text-right text-mute">Delivery</td><td className="td text-right mono">{lkr(o.delivery_fee)}</td></tr><tr><td colSpan={3} className="td text-right font-semibold">Total</td><td className="td text-right mono font-semibold text-accent">{lkr(o.total_amount)}</td></tr></tfoot></table></section>
          <section className="card p-5"><h2 className="font-semibold mb-3">Status history</h2><ol className="grid gap-2 text-sm">{(d.history as Record<string, string>[]).map((h, i) => <li key={i} className="flex justify-between gap-3"><span><b>{label(h.status)}</b>{h.note && <span className="text-mute"> — {h.note}</span>}</span><span className="text-xs text-mute">{fmtDate(h.created_at, true)}</span></li>)}</ol>{shipment && <p className="text-xs text-mute mt-3 mono">Shipment: {String(shipment.courier_name ?? "")} · {String(shipment.tracking_number ?? "")}</p>}</section>
        </div>
        <OrderActions id={String(o.id)} status={String(o.order_status)} paymentStatus={String(o.payment_status)} method={String(o.payment_method)} canPay={canAccess(s.roles, "payments")} canStatus />
      </div>
    </div>
  );
}
