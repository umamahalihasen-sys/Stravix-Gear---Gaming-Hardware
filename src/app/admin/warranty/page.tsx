import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { signFile } from "@/lib/services";
import { fmtDate } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { ClaimEditor } from "@/components/admin";

export const metadata = { title: "Warranty claims" };
export default async function WarrantyAdmin() {
  await guard("warranty");
  const rows = await q<{ id: string; claim_number: string; claim_status: string; serial_number: string; issue_description: string; submitted_at: Date; product: string; order_number: string; purchased: Date; months: number; full_name: string; inspection_notes: string | null; resolution_notes: string | null }>(sql`select c.id, c.claim_number, c.claim_status, c.serial_number, c.issue_description, c.submitted_at, oi.product_name_snapshot as product, o.order_number, o.created_at as purchased, oi.warranty_months_snapshot as months, u.full_name, c.inspection_notes, c.resolution_notes from warranty_claims c join order_items oi on oi.id=c.order_item_id join orders o on o.id=oi.order_id join users u on u.id=c.user_id order by c.submitted_at desc limit 100`);
  const att = rows.length ? await q<{ warranty_claim_id: string; file_url: string }>(sql`select warranty_claim_id, file_url from warranty_claim_attachments where warranty_claim_id in (${sql.join(rows.map((r) => sql`${r.id}::uuid`), sql`, `)})`) : [];
  return (
    <div><PageTitle title="Warranty claims" sub="Verify purchase records, check warranty validity and update status — customers are notified automatically." />
      <div className="grid gap-3">{rows.map((r) => { const exp = new Date(r.purchased); exp.setMonth(exp.getMonth() + r.months); const valid = exp >= new Date(r.submitted_at); return (
        <div key={r.id} className="card p-4 grid lg:grid-cols-[1fr_auto] gap-3">
          <div className="text-sm grid gap-1"><div className="flex flex-wrap items-center gap-2"><span className="mono">{r.claim_number}</span><StatusBadge status={r.claim_status} /><span className={`badge ${valid ? "text-ok border-ok/40" : "text-bad border-bad/40"}`}>{valid ? "Warranty valid" : "Warranty expired"} · until {fmtDate(exp)}</span></div>
            <p>{r.product} <span className="text-mute">· {r.full_name} · order {r.order_number} · serial <span className="mono">{r.serial_number}</span></span></p><p className="text-mute">{r.issue_description}</p>
            <div className="flex gap-3 text-xs">{att.filter((a) => a.warranty_claim_id === r.id).map((a, i) => <a key={i} href={signFile(a.file_url, 600)} target="_blank" rel="noopener noreferrer" className="text-accent">Attachment {i + 1} (link expires in 10 min)</a>)}</div></div>
          <div className="self-start"><ClaimEditor id={r.id} status={r.claim_status} inspection={r.inspection_notes ?? ""} resolution={r.resolution_notes ?? ""} /></div></div>); })}
        {!rows.length && <p className="card p-8 text-center text-mute">No claims yet.</p>}</div></div>
  );
}
