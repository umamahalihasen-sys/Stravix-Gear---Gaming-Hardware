import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { COMPANY, lkr, fmtDate, label } from "@/lib/utils";
import { PrintButton } from "@/components/client";

export const metadata = { title: "Receipt" };
export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  await guard("pos"); const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [s] = await q<{ receipt_number: string; created_at: Date; subtotal: number; discount_total: number; total_amount: number; payment_method: string; sale_status: string; store: string; cashier: string | null }>(sql`select ps.receipt_number, ps.created_at, ps.subtotal::float, ps.discount_total::float, ps.total_amount::float, ps.payment_method, ps.sale_status, st.name as store, u.full_name as cashier from pos_sales ps join stores st on st.id=ps.store_id left join users u on u.id=ps.cashier_id where ps.id=${id}::uuid`);
  if (!s) notFound();
  const items = await q<{ name: string; quantity: number; unit_price: number; line_total: number }>(sql`select p.name, i.quantity, i.unit_price::float, i.line_total::float from pos_sale_items i join products p on p.id=i.product_id where i.pos_sale_id=${id}::uuid`);
  return (
    <div className="max-w-sm mx-auto"><div className="flex justify-end mb-3"><PrintButton label="Print receipt" /></div>
      <div className="bg-white text-black p-5 text-xs font-mono print-area">
        <p className="text-center font-bold text-base">{COMPANY.name}</p><p className="text-center">{s.store}<br />{COMPANY.phone}</p><hr className="my-2 border-dashed border-black" />
        <p>Receipt: {s.receipt_number}<br />{fmtDate(s.created_at, true)}<br />Cashier: {s.cashier}</p><hr className="my-2 border-dashed border-black" />
        {items.map((i, k) => <div key={k} className="mb-1"><p>{i.name}</p><p className="flex justify-between"><span>{i.quantity} × {lkr(i.unit_price)}</span><span>{lkr(i.line_total)}</span></p></div>)}
        <hr className="my-2 border-dashed border-black" /><p className="flex justify-between"><span>Subtotal</span><span>{lkr(s.subtotal)}</span></p><p className="flex justify-between"><span>Discount</span><span>-{lkr(s.discount_total)}</span></p><p className="flex justify-between font-bold text-sm"><span>TOTAL</span><span>{lkr(s.total_amount)}</span></p><p>Paid by: {label(s.payment_method)}</p>
        {s.sale_status === "returned" && <p className="text-center font-bold mt-2">** RETURNED **</p>}<hr className="my-2 border-dashed border-black" /><p className="text-center">Thank you! Warranty per product terms.</p>
      </div></div>
  );
}
