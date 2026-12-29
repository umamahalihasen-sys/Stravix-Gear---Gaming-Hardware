import { listProducts } from "@/lib/catalog";
import { Breadcrumbs, PageTitle, ProductGrid, Empty, Pagination } from "@/components/common";

export const metadata = { title: "Deals & Special Offers" };
export default async function DealsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const r = await listProducts({ onSale: true, sort: "discount", page: Number(sp.page ?? 1), pageSize: 12 });
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Deals"]]} />
      <PageTitle title="Deals & Special Offers" sub="Limited-time price drops on genuine hardware. Use code WELCOME10 for 10% off your first order." />
      {r.items.length ? <><ProductGrid items={r.items} /><Pagination page={r.page} pages={r.pages} base="/deals" params={{}} /></> : <Empty title="No active deals right now" text="Check back soon." />}
    </div>
  );
}
