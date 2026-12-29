import Link from "next/link";
import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { lkr, fmtDate, label, ORDER_STATUSES } from "@/lib/utils";
import { PageTitle, StatusBadge, Pagination } from "@/components/common";

export const metadata = { title: "Orders" };
export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  await guard("orders"); const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1)); const like = `%${sp.q ?? ""}%`; const st = ORDER_STATUSES.includes(sp.status as never) ? sp.status! : "";
  const where = sql`o.deleted_at is null and (o.order_number ilike ${like} or o.customer_name ilike ${like} or o.customer_email ilike ${like}) ${st ? sql`and o.order_status=${st}` : sql``}`;
  const [rows, [{ n }]] = await Promise.all([
    q<{ id: string; order_number: string; created_at: Date; customer_name: string; delivery_method: string; payment_method: string; payment_status: string; order_status: string; total_amount: number; order_source: string }>(sql`select o.id, o.order_number, o.created_at, o.customer_name, o.delivery_method, o.payment_method, o.payment_status, o.order_status, o.total_amount::float, o.order_source from orders o where ${where} order by o.created_at desc limit 25 offset ${(page - 1) * 25}`),
    q<{ n: number }>(sql`select count(*)::int as n from orders o where ${where}`),
  ]);
  return (
    <div>
      <PageTitle title="Orders" sub={`${n} orders`} />
      <form className="flex flex-wrap gap-2 mb-4"><input name="q" className="input w-64" placeholder="Order #, name or email" defaultValue={sp.q} /><select name="status" className="input w-48" defaultValue={st}><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select><button className="btn btn-ghost">Filter</button></form>
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Order</th><th className="th">Customer</th><th className="th">Delivery</th><th className="th">Payment</th><th className="th">Status</th><th className="th text-right">Total</th><th className="th" /></tr></thead>
        <tbody>{rows.map((o) => <tr key={o.id}><td className="td"><span className="mono">{o.order_number}</span><p className="text-[11px] text-mute">{fmtDate(o.created_at, true)}{o.order_source !== "online" ? ` · ${o.order_source}` : ""}</p></td><td className="td">{o.customer_name}</td><td className="td text-xs">{label(o.delivery_method)}</td><td className="td"><StatusBadge status={o.payment_status} /><p className="text-[11px] text-mute mt-0.5">{label(o.payment_method)}</p></td><td className="td"><StatusBadge status={o.order_status} /></td><td className="td text-right mono">{lkr(o.total_amount)}</td><td className="td text-right"><Link href={`/admin/orders/${o.id}`} className="btn btn-ghost btn-sm">Open</Link></td></tr>)}</tbody></table></div>
      <Pagination page={page} pages={Math.max(1, Math.ceil(n / 25))} base="/admin/orders" params={{ q: sp.q, status: sp.status }} />
    </div>
  );
}
