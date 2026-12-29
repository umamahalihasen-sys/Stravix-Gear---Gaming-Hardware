import Link from "next/link";
import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { canAccess, lkr } from "@/lib/utils";
import { PageTitle, StatusBadge, Pagination } from "@/components/common";
import { ApiButton } from "@/components/client";

export const metadata = { title: "Products" };
export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const s = await guard("products"); const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1)); const like = `%${sp.q ?? ""}%`;
  const [rows, [{ n }]] = await Promise.all([
    q<{ id: string; sku: string; name: string; brand: string | null; category: string | null; selling_price: number; status: string; image_status: string; stock: number }>(sql`select p.id, p.sku, p.name, b.name as brand, c.name as category, p.selling_price::float, p.status, p.image_status, coalesce((select sum(quantity_on_hand-quantity_reserved) from inventory i where i.product_id=p.id),0)::int as stock from products p left join brands b on b.id=p.brand_id left join categories c on c.id=p.category_id where p.deleted_at is null and (p.name ilike ${like} or p.sku ilike ${like}) order by p.created_at desc limit 25 offset ${(page - 1) * 25}`),
    q<{ n: number }>(sql`select count(*)::int as n from products where deleted_at is null and (name ilike ${like} or sku ilike ${like})`),
  ]);
  const canEdit = canAccess(s.roles, "products_write");
  return (
    <div>
      <PageTitle title="Products" sub={`${n} products`} right={canEdit && <Link href="/admin/products/new" className="btn btn-primary">Add product</Link>} />
      <form className="mb-4 flex gap-2 max-w-md"><input name="q" className="input" placeholder="Search name or SKU" defaultValue={sp.q} /><button className="btn btn-ghost">Search</button></form>
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">SKU</th><th className="th">Product</th><th className="th">Category</th><th className="th text-right">Price</th><th className="th text-right">Stock</th><th className="th">Status</th><th className="th">Image review</th><th className="th" /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="td mono text-xs">{r.sku}</td><td className="td max-w-xs"><p className="truncate">{r.name}</p><p className="text-xs text-mute">{r.brand}</p></td><td className="td text-xs">{r.category}</td><td className="td text-right mono">{lkr(r.selling_price)}</td><td className={`td text-right mono ${r.stock <= 0 ? "text-bad" : ""}`}>{r.stock}</td><td className="td"><StatusBadge status={r.status} /></td><td className="td"><StatusBadge status={r.image_status} /></td>
          <td className="td text-right whitespace-nowrap">{canEdit && <><Link className="btn btn-ghost btn-sm" href={`/admin/products/${r.id}`}>Edit</Link> <ApiButton className="btn btn-danger btn-sm" path={`admin/products/${r.id}`} method="DELETE" confirm={`Delete “${r.name}”? It will be removed from the store (order history is preserved).`} success="Product deleted">Delete</ApiButton></>}</td></tr>)}</tbody></table></div>
      <Pagination page={page} pages={Math.max(1, Math.ceil(n / 25))} base="/admin/products" params={{ q: sp.q }} />
    </div>
  );
}
