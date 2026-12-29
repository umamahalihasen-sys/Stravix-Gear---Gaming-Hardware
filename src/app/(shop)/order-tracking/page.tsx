import Link from "next/link";
import { headers } from "next/headers";
import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { getSession } from "@/lib/auth";
import { getOrderDetail } from "@/lib/commerce";
import { lkr, fmtDate, label } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { Breadcrumbs, PageTitle, StatusBadge } from "@/components/common";

export const metadata = { title: "Order Tracking" };
const FLOW_HOME = ["pending", "confirmed", "processing", "shipped", "out_for_delivery", "delivered"];
const FLOW_PICK = ["pending", "confirmed", "processing", "ready_for_pickup", "delivered"];

export default async function TrackingPage({ searchParams }: { searchParams: Promise<{ order?: string; email?: string; placed?: string }> }) {
  const sp = await searchParams; const s = await getSession();
  let d = null; let error = "";
  if (sp.order) {
    const ip = getClientIp(await headers());
    d = await getOrderDetail({ orderNumber: sp.order.trim().toUpperCase() });
    const owner = s && d && (d.order.user_id === s.id || s.roles.some((r) => r !== "customer"));
    const allowed = owner ? true : await checkRateLimit(`track-page:${ip}`, 20, 600_000);
    if (!owner && (!allowed || !d || !sp.email || String(d.order.customer_email ?? "").toLowerCase() !== sp.email.trim().toLowerCase())) { d = null; error = "We couldn't find an order matching those details."; }
  }
  const o = d?.order as Record<string, string | null> | undefined;
  const shipment = d?.shipment as Record<string, string | number | Date | null> | null | undefined;
  const flow = o?.delivery_method === "home_delivery" ? FLOW_HOME : FLOW_PICK;
  const idx = o ? flow.indexOf(String(o.order_status ?? "")) : -1;
  return (
    <div className="container-x pb-14 max-w-4xl">
      <Breadcrumbs items={[["Order tracking"]]} />
      <PageTitle title="Track your order" />
      {sp.placed && o && <div className="card !border-ok/40 p-4 mb-5 flex gap-3 text-sm"><CheckCircle2 className="text-ok shrink-0" /><div><p className="font-semibold">Thank you! Your order {String(o.order_number)} has been placed.</p><p className="text-mute">{o.payment_status === "paid" ? "Payment verified." : o.payment_method === "bank_transfer" ? "Please transfer the total to our bank account and quote your order number. Stock is held for 24 hours." : o.payment_method === "cod" ? "Pay cash on delivery." : "Awaiting payment confirmation from the gateway."}</p></div></div>}
      <form className="card p-4 grid sm:grid-cols-[1fr_1fr_auto] gap-3 mb-6" method="get">
        <input className="input mono" name="order" placeholder="Order number e.g. SG-20250101-ABCDE" defaultValue={sp.order} required aria-label="Order number" />
        {!s && <input className="input" type="email" name="email" placeholder="Email used at checkout" defaultValue={sp.email} required aria-label="Email" />}
        <button className="btn btn-primary">Track</button>
      </form>
      {error && <p className="text-bad text-sm" role="alert">{error}</p>}
      {o && d && (
        <div className="grid gap-5">
          <div className="card p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div><p className="label">Order number</p><p className="mono">{o.order_number}</p></div>
            <div><p className="label">Placed</p><p>{fmtDate(o.created_at, true)}</p></div>
            <div><p className="label">Payment</p><StatusBadge status={String(o.payment_status ?? "")} /> <span className="text-xs text-mute ml-1">{label(String(o.payment_method ?? ""))}</span></div>
            <div><p className="label">Delivery</p><p>{label(String(o.delivery_method ?? ""))}</p></div>
            {shipment?.tracking_number && <div><p className="label">Courier / tracking</p><p className="mono">{String(shipment.courier_name ?? "")} · {String(shipment.tracking_number)}</p></div>}
            {o.pickup_reference && <div><p className="label">Pickup reference</p><p className="mono text-accent">{String(o.pickup_reference)}</p><p className="text-xs text-mute">{String(o.pickup_store_name ?? "")}</p></div>}
            <div><p className="label">Current status</p><StatusBadge status={String(o.order_status ?? "")} /></div>
            <div><p className="label">Total</p><p className="mono font-semibold">{lkr(o.total_amount)}</p></div>
          </div>
          {["cancelled", "refunded"].includes(String(o.order_status ?? "")) ? <div className="card p-5 flex gap-3 border-bad/40"><XCircle className="text-bad" /><p>This order is {String(o.order_status)}.</p></div> : (
            <ol className="card p-5 grid sm:grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-4">{flow.map((st, i) => <li key={st} className="flex sm:flex-col items-center sm:text-center gap-2 text-xs">{i <= idx ? <CheckCircle2 className="text-accent" size={22} /> : <Circle className="text-line" size={22} />}<span className={i <= idx ? "text-ink font-medium" : "text-mute"}>{label(st)}</span></li>)}</ol>)}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="card p-5"><h2 className="font-semibold mb-3">Items</h2><ul className="grid gap-3 text-sm">{(d.items as Record<string, string | number>[]).map((i) => <li key={String(i.id)} className="flex justify-between gap-3"><span>{i.quantity} × {i.product_name_snapshot}</span><span className="mono">{lkr(i.line_total)}</span></li>)}</ul>
              <dl className="border-t border-line mt-3 pt-3 grid gap-1 text-sm"><div className="flex justify-between"><dt className="text-mute">Subtotal</dt><dd className="mono">{lkr(o.subtotal)}</dd></div>{Number(o.discount_total) > 0 && <div className="flex justify-between"><dt className="text-mute">Discount</dt><dd className="mono">−{lkr(o.discount_total)}</dd></div>}<div className="flex justify-between"><dt className="text-mute">Delivery</dt><dd className="mono">{lkr(o.delivery_fee)}</dd></div><div className="flex justify-between font-semibold"><dt>Total</dt><dd className="mono">{lkr(o.total_amount)}</dd></div></dl>
              <Link href={`/invoice/${String(o.order_number)}${!s ? `?email=${encodeURIComponent(sp.email ?? "")}` : ""}`} className="btn btn-ghost btn-sm mt-4">View invoice</Link>
              {o.payment_status === "pending" && ["card", "local_wallet"].includes(String(o.payment_method ?? "")) && o.order_status === "pending" && s?.id === o.user_id && <Link href={`/pay/${String(o.order_number)}`} className="btn btn-primary btn-sm mt-4 ml-2">Pay now</Link>}</div>
            <div className="card p-5"><h2 className="font-semibold mb-3">Status history</h2><ol className="grid gap-3 border-l border-line ml-2">{(d.history as Record<string, string>[]).map((h, i) => <li key={i} className="pl-4 relative text-sm"><span className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-accent" /><p className="font-medium">{label(h.status)}</p><p className="text-xs text-mute">{fmtDate(h.created_at, true)}{h.note ? ` · ${h.note}` : ""}</p></li>)}</ol></div>
          </div>
        </div>)}
    </div>
  );
}
