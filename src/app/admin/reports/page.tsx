import Link from "next/link";
import { guard } from "@/lib/admin-guard";
import { REPORTS, runReport } from "@/lib/reports";
import { lkr, fmtDate } from "@/lib/utils";
import { PageTitle } from "@/components/common";
import { PrintButton } from "@/components/client";

export const metadata = { title: "Reports" };
const MONEY = /sales|revenue|total|amount|value|cost|profit/;
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ type?: string; from?: string; to?: string }> }) {
  await guard("reports"); const sp = await searchParams; const type = sp.type && REPORTS[sp.type] ? sp.type : "monthly";
  const rows = await runReport(type, sp.from, sp.to); const cols = rows[0] ? Object.keys(rows[0]) : [];
  const qs = new URLSearchParams({ ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}) });
  const fmt = (k: string, v: unknown) => v instanceof Date ? fmtDate(v, true) : typeof v === "number" && MONEY.test(k) && !k.includes("pct") ? lkr(v) : String(v ?? "—");
  return (
    <div><PageTitle title="Reports & analytics" sub={REPORTS[type]} right={<div className="flex gap-2 no-print"><a className="btn btn-ghost" href={`/api/v1/admin/reports/${type}?format=csv&${qs}`}>Export Excel (CSV)</a><PrintButton label="Export PDF" /></div>} />
      <div className="flex flex-wrap gap-2 mb-4 no-print">{Object.entries(REPORTS).map(([k, l]) => <Link key={k} href={`/admin/reports?type=${k}&${qs}`} className={`btn btn-sm ${k === type ? "btn-primary" : "btn-ghost"}`}>{l}</Link>)}</div>
      <form className="flex flex-wrap items-end gap-2 mb-4 no-print"><input type="hidden" name="type" value={type} /><div><label className="label">From</label><input type="date" name="from" className="input" defaultValue={sp.from} /></div><div><label className="label">To</label><input type="date" name="to" className="input" defaultValue={sp.to} /></div><button className="btn btn-ghost">Apply</button></form>
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr>{cols.map((c) => <th key={c} className="th">{c.replace(/_/g, " ")}</th>)}</tr></thead><tbody>{rows.slice(0, 500).map((r, i) => <tr key={i}>{cols.map((c) => <td key={c} className="td text-xs">{fmt(c, r[c])}</td>)}</tr>)}{!rows.length && <tr><td className="td text-center text-mute py-8">No data for this period</td></tr>}</tbody></table></div>
      <p className="text-xs text-mute mt-3">{rows.length} rows{rows.length > 500 ? " (first 500 shown; export includes all)" : ""}. Sales reports combine paid online orders and completed showroom sales.</p>
    </div>
  );
}
