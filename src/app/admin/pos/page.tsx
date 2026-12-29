import { eq } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { stores } from "@/db/schema";
import { PageTitle } from "@/components/common";
import { Pos } from "@/components/admin";

export const metadata = { title: "POS" };
export default async function PosPage() {
  const s = await guard("pos");
  const st = await db.select().from(stores).where(eq(stores.status, "active"));
  const maxPct = s.roles.some((r) => ["administrator", "sales_manager"].includes(r)) ? 100 : 5;
  return (<div><PageTitle title="Showroom POS" sub="Scan or search items, record payment, print the receipt. Inventory updates instantly." /><Pos stores={st.filter((x) => x.storeType === "showroom").map((x) => ({ id: x.id, name: x.name }))} maxDiscountPct={maxPct} /></div>);
}
