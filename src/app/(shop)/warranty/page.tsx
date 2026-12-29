import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { q } from "@/lib/catalog";
import { fmtDate } from "@/lib/utils";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { WarrantyForm } from "@/components/forms";

export const metadata = { title: "Warranty Claim" };
export default async function WarrantyPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/warranty");
  const rows = await q<{ id: string; name: string; order_number: string; created_at: Date; months: number }>(sql`select oi.id, oi.product_name_snapshot as name, o.order_number, o.created_at, oi.warranty_months_snapshot as months from order_items oi join orders o on o.id=oi.order_id where o.user_id=${s.id}::uuid and o.order_status not in ('pending','cancelled','refunded') order by o.created_at desc`);
  const items = rows.map((r) => { const e = new Date(r.created_at); e.setMonth(e.getMonth() + r.months); return { id: r.id, label: `${r.order_number} · ${r.name} (warranty until ${fmtDate(e)})`, expired: e < new Date() }; });
  return (
    <div className="container-x pb-14 max-w-3xl">
      <Breadcrumbs items={[["Warranty claim"]]} /><PageTitle title="Submit a Warranty Claim" sub="Warranty is verified against your purchase record." />
      <WarrantyForm items={items} />
    </div>
  );
}
