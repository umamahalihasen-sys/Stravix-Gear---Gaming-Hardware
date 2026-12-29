import Link from "next/link";
import { desc } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { quotations } from "@/db/schema";
import { lkr, fmtDate } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";

export const metadata = { title: "Quotations" };
export default async function QuotationsPage() {
  await guard("quotations");
  const rows = await db.select().from(quotations).orderBy(desc(quotations.createdAt)).limit(100);
  return (
    <div><PageTitle title="Quotation requests" />
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Number</th><th className="th">Customer</th><th className="th">Received</th><th className="th">Valid until</th><th className="th text-right">Total</th><th className="th">Status</th><th className="th" /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="td mono">{r.quotationNumber}</td><td className="td">{r.customerName}<p className="text-xs text-mute">{r.businessName ?? r.customerEmail}</p></td><td className="td text-xs">{fmtDate(r.createdAt)}</td><td className="td text-xs">{fmtDate(r.validUntil)}</td><td className="td text-right mono">{Number(r.totalAmount) ? lkr(r.totalAmount) : "—"}</td><td className="td"><StatusBadge status={r.status} /></td><td className="td text-right"><Link className="btn btn-ghost btn-sm" href={`/admin/quotations/${r.id}`}>Open</Link></td></tr>)}
          {!rows.length && <tr><td colSpan={7} className="td text-center text-mute py-8">No quotation requests yet</td></tr>}</tbody></table></div></div>
  );
}
