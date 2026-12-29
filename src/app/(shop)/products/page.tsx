import Link from "next/link";
import { listProducts, getCategoryTree, getBrands, getCategorySpecFilters } from "@/lib/catalog";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { wishlists } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ProductGrid, Pagination, Breadcrumbs, Empty } from "@/components/common";
import { CatalogControls, type CatalogSP } from "@/components/catalog-controls";

export const metadata = {
  title: "Products",
  description: "Browse genuine gaming hardware, components, peripherals and complete systems with live stock and LKR pricing.",
};

type RawSP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const SORTS = new Set(["", "popular", "rating", "price_asc", "price_desc", "discount", "name"]);

export default async function ProductsPage({ searchParams }: { searchParams: Promise<RawSP> }) {
  const raw = await searchParams;
  const sp: CatalogSP = {};
  for (const [k, v] of Object.entries(raw)) {
    const val = one(v);
    if (val) sp[k] = val;
  }
  if (!SORTS.has(sp.sort ?? "")) delete sp.sort;
  if (sp.view !== "list") delete sp.view;

  const specParams = (Array.isArray(raw.spec) ? raw.spec : raw.spec ? [raw.spec] : []).filter(Boolean);
  const specs = specParams
    .map((s) => {
      const idx = s.indexOf(":");
      return idx > 0 ? { name: s.slice(0, idx), value: s.slice(idx + 1) } : null;
    })
    .filter((s): s is { name: string; value: string } => !!s);

  const s = await getSession();
  const [res, cats, brands, wished, specGroups] = await Promise.all([
    listProducts({
      q: sp.q,
      category: sp.category,
      brand: sp.brand,
      minPrice: sp.min ? Number(sp.min) : undefined,
      maxPrice: sp.max ? Number(sp.max) : undefined,
      inStock: sp.stock === "in",
      minWarranty: sp.warranty ? Number(sp.warranty) : undefined,
      condition: sp.condition,
      specs,
      sort: sp.sort,
      page: Math.max(1, Number(sp.page ?? 1)),
      pageSize: 12,
    }),
    getCategoryTree(),
    getBrands(),
    s ? db.select({ id: wishlists.productId }).from(wishlists).where(eq(wishlists.userId, s.id)) : Promise.resolve([]),
    sp.category ? getCategorySpecFilters(sp.category, 3) : Promise.resolve([]),
  ]);

  const active = cats.flatMap((c) => [c, ...c.children]).find((c) => c.slug === sp.category);
  const cleanSpecs = specParams.filter((x) => x.includes(":"));
  const hasFilter = Object.entries(sp).some(([k, v]) => v && !["page", "sort", "view"].includes(k)) || cleanSpecs.length > 0;
  const resetHref = `/products${sp.q ? `?q=${encodeURIComponent(sp.q)}` : ""}`;

  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Products", active || sp.q ? "/products" : undefined], ...(active ? [[active.name] as [string]] : [])]} />
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{active?.name ?? (sp.q ? `Results for “${sp.q}”` : "All Products")}</h1>
          <p className="text-sm text-mute mt-1.5">
            {sp.q ? "Showing products matching your search." : active ? `Shop ${active.name.toLowerCase()} with live stock and genuine warranty.` : "Components, peripherals and complete systems with live stock."}
          </p>
        </div>
      </div>

      <CatalogControls
        cats={cats.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          product_count: c.product_count,
          children: c.children.map((k) => ({ id: k.id, name: k.name, slug: k.slug, product_count: k.product_count })),
        }))}
        brands={brands.map((b) => ({ id: b.id, name: b.name, slug: b.slug, product_count: b.product_count }))}
        specGroups={specGroups}
        sp={sp}
        specsSelected={cleanSpecs}
        total={res.total}
      >
        {res.items.length ? (
          <>
            <ProductGrid items={res.items} wished={wished.map((x) => x.id)} layout={sp.view === "list" ? "list" : "grid"} />
            <Pagination page={res.page} pages={res.pages} base="/products" params={sp} />
          </>
        ) : (
          <Empty
            title="No products match your filters"
            text={hasFilter ? "Try removing a filter, widening your price range or searching for something else." : "No products are available right now. Please check back soon."}
            action={
              hasFilter ? (
                <Link href={resetHref} className="btn btn-primary">Clear filters</Link>
              ) : (
                <Link href="/" className="btn btn-primary">Back to home</Link>
              )
            }
          />
        )}
      </CatalogControls>
    </div>
  );
}
