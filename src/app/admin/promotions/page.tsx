import { desc } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { lkr, fmtDate } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { CouponForm } from "@/components/admin";
import { ApiButton } from "@/components/client";

export const metadata = { title: "Promotions" };
export default async function PromotionsPage() {
  await guard("promotions");
  const rows = await db.select().from(coupons).orderBy(desc(coupons.startDate));
  return (
    <div className="grid gap-6"><PageTitle title="Promotions & coupons" sub="Product discounts are managed per product (selling vs original price). Create coupon campaigns here." />
      <CouponForm />
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Code</th><th className="th">Discount</th><th className="th text-right">Min order</th><th className="th text-right">Used</th><th className="th">Expires</th><th className="th">Status</th><th className="th" /></tr></thead>
        <tbody>{rows.map((c) => <tr key={c.id}><td className="td mono">{c.code}<p className="text-[11px] text-mute font-sans">{c.description}</p></td><td className="td">{c.discountType === "percent" ? `${Number(c.discountValue)}%` : lkr(c.discountValue)}</td><td className="td text-right mono">{lkr(c.minimumOrder)}</td><td className="td text-right mono">{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ""}</td><td className="td text-xs">{fmtDate(c.expiryDate)}</td><td className="td"><StatusBadge status={c.status} /></td>
          <td className="td text-right"><ApiButton className="btn btn-ghost btn-sm" path={`admin/coupons/${c.id}`} method="PATCH" body={{ status: c.status === "active" ? "inactive" : "active" }}>{c.status === "active" ? "Deactivate" : "Activate"}</ApiButton></td></tr>)}</tbody></table></div></div>
  );
}
