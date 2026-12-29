import Link from "next/link";
import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { lkr, fmtDate, label } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { ApiButton } from "@/components/client";

export const metadata = { title: "Payments" };
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await guard("payments"); const view = (await searchParams).view ?? "all";
  const filter = view === "bank" ? sql`and p.payment_method='bank_transfer' and p.payment_status='pending'` : view === "cod" ? sql`and p.payment_method='cod'` : view === "failed" ? sql`and p.payment_status='failed'` : sql``;
  const [rows, events] = await Promise.all([
    q<{ order_id: string; order_number: string; payment_method: string; payment_status: string; amount: number; gateway_reference: string | null; created_at: Date; paid_at: Date | null; order_status: string }>(sql`select p.order_id, o.order_number, p.payment_method, p.payment_status, p.amount::float, p.gateway_reference, p.created_at, p.paid_at, o.order_status from payments p join orders o on o.id=p.order_id where true ${filter} order by p.created_at desc limit 60`),
    q<{ event_reference: string; event_type: string; verification_status: string; received_at: Date }>(sql`select event_reference, event_type, verification_status, received_at from payment_events order by received_at desc limit 8`),
  ]);
  return (
    <div className="grid gap-6">
      <PageTitle title="Payments" sub="Gateway transactions, bank transfers and cash on delivery" />
      <div className="flex gap-2 flex-wrap">{[["all", "All"], ["bank", "Bank transfers to review"], ["cod", "COD"], ["failed", "Failed"]].map(([k, l]) => <Link key={k} href={`/admin/payments?view=${k}`} className={`btn btn-sm ${view === k ? "btn-primary" : "btn-ghost"}`}>{l}</Link>)}</div>
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Order</th><th className="th">Method</th><th className="th">Status</th><th className="th text-right">Amount</th><th className="th">Reference</th><th className="th">Date</th><th className="th" /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.order_id}><td className="td"><Link className="mono text-accent" href={`/admin/orders/${r.order_id}`}>{r.order_number}</Link></td><td className="td text-xs">{label(r.payment_method)}</td><td className="td"><StatusBadge status={r.payment_status} /></td><td className="td text-right mono">{lkr(r.amount)}</td><td className="td mono text-xs">{r.gateway_reference ?? "—"}</td><td className="td text-xs text-mute">{fmtDate(r.paid_at ?? r.created_at, true)}</td>
          <td className="td text-right whitespace-nowrap">{r.payment_status !== "paid" && r.payment_status !== "refunded" && !["cancelled", "refunded"].includes(r.order_status) && <><ApiButton className="btn btn-primary btn-sm" path={`admin/orders/${r.order_id}/payment`} body={{ action: "verify" }} confirm="Mark as paid after confirming receipt of funds?" success="Verified">Verify</ApiButton> <ApiButton className="btn btn-danger btn-sm" path={`admin/orders/${r.order_id}/payment`} body={{ action: "reject" }} confirm="Reject this payment?">Reject</ApiButton></>}</td></tr>)}
          {!rows.length && <tr><td colSpan={7} className="td text-center text-mute py-8">No payments</td></tr>}</tbody></table></div>
      <section><h2 className="font-semibold mb-2">Recent gateway notifications</h2><div className="card overflow-x-auto"><table className="w-full"><tbody>{events.map((e, i) => <tr key={i}><td className="td mono text-xs">{e.event_reference}</td><td className="td text-xs">{e.event_type}</td><td className="td"><StatusBadge status={e.verification_status === "verified" ? "verified" : "failed"} /></td><td className="td text-xs text-mute">{fmtDate(e.received_at, true)}</td></tr>)}{!events.length && <tr><td className="td text-mute text-center">No gateway events yet</td></tr>}</tbody></table></div></section>
    </div>
  );
}
