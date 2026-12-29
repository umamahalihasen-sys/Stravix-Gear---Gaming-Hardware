import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { lkr, fmtDate } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { ApiButton } from "@/components/client";

export const metadata = { title: "Customers" };
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await guard("customers"); const like = `%${(await searchParams).q ?? ""}%`;
  const rows = await q<{ id: string; full_name: string; email: string; phone: string | null; account_status: string; created_at: Date; orders: number; spent: number; last_order: Date | null }>(sql`select u.id, u.full_name, u.email, u.phone, u.account_status, u.created_at, count(o.id)::int as orders, coalesce(sum(o.total_amount) filter (where o.payment_status='paid'),0)::float as spent, max(o.created_at) as last_order from users u join user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id and r.name='customer' left join orders o on o.user_id=u.id where u.deleted_at is null and (u.full_name ilike ${like} or u.email ilike ${like} or u.phone ilike ${like}) group by u.id order by u.created_at desc limit 100`);
  const canManage = s.roles.some((r) => ["administrator", "sales_manager"].includes(r));
  return (
    <div><PageTitle title="Customers" sub={`${rows.length} accounts shown`} />
      <form className="mb-4 flex gap-2 max-w-md"><input name="q" className="input" placeholder="Search name, email or phone" /><button className="btn btn-ghost">Search</button></form>
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Customer</th><th className="th">Phone</th><th className="th">Joined</th><th className="th text-right">Orders</th><th className="th text-right">Lifetime value</th><th className="th">Status</th><th className="th" /></tr></thead>
        <tbody>{rows.map((c) => <tr key={c.id}><td className="td">{c.full_name}<p className="text-xs text-mute">{c.email}</p></td><td className="td text-xs">{c.phone}</td><td className="td text-xs">{fmtDate(c.created_at)}</td><td className="td text-right mono">{c.orders}</td><td className="td text-right mono">{lkr(c.spent)}</td><td className="td"><StatusBadge status={c.account_status} /></td>
          <td className="td text-right">{canManage && <ApiButton className="btn btn-ghost btn-sm" path={`admin/users/${c.id}`} method="PATCH" body={{ accountStatus: c.account_status === "active" ? "suspended" : "active" }} confirm={`${c.account_status === "active" ? "Suspend" : "Reactivate"} ${c.full_name}?`}>{c.account_status === "active" ? "Suspend" : "Reactivate"}</ApiButton>}</td></tr>)}</tbody></table></div></div>
  );
}
