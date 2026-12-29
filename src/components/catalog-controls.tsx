"use client";
import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, LayoutGrid, List, X, ChevronDown } from "lucide-react";

type Cat = {
  id: string;
  name: string;
  slug: string;
  product_count: number;
  children: { id: string; name: string; slug: string; product_count: number }[];
};
type Brand = { id: string; name: string; slug: string; product_count: number };
type SpecGroup = { name: string; values: { value: string; count: number }[] };

export type CatalogSP = Record<string, string>;

function buildQuery(base: CatalogSP, overrides: Record<string, string | null>, extraSpecs?: string[]) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(base)) {
    if (!v || k === "spec") continue;
    if (overrides[k] === null) continue;
    if (k in overrides && overrides[k] !== undefined && k !== "spec") {
      const ov = overrides[k];
      if (ov) p.set(k, ov);
      continue;
    }
    p.set(k, v);
  }
  for (const [k, v] of Object.entries(overrides)) {
    if (!(k in base) && v) p.set(k, v);
  }
  for (const s of extraSpecs ?? []) p.append("spec", s);
  const qs = p.toString();
  return `/products${qs ? `?${qs}` : ""}`;
}

export function CatalogControls({
  cats,
  brands,
  specGroups,
  sp,
  specsSelected,
  total,
  children,
}: {
  cats: Cat[];
  brands: Brand[];
  specGroups: SpecGroup[];
  sp: CatalogSP;
  specsSelected: string[];
  total: number;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const view = sp.view === "list" ? "list" : "grid";
  const sort = sp.sort ?? "";

  const activeCount =
    (sp.category ? 1 : 0) +
    (sp.brand ? 1 : 0) +
    (sp.min ? 1 : 0) +
    (sp.max ? 1 : 0) +
    (sp.warranty ? 1 : 0) +
    (sp.condition ? 1 : 0) +
    (sp.stock === "in" ? 1 : 0) +
    specsSelected.length;

  function push(overrides: Record<string, string | null>, extraSpecs?: string[]) {
    startTransition(() => router.push(buildQuery(sp, overrides, extraSpecs)));
  }

  // Active chips with removal links
  const removeHref = (key: string, value?: string) => {
    if (key === "spec" && value) return buildQuery(sp, {}, specsSelected.filter((s) => s !== value));
    return buildQuery(sp, { [key]: null, page: null });
  };
  const chips: { key: string; label: string; href: string }[] = [];
  if (sp.q) chips.push({ key: "q", label: `Search: ${sp.q}`, href: removeHref("q") });
  if (sp.category) {
    const c = cats.flatMap((x) => [x, ...x.children]).find((x) => x.slug === sp.category);
    chips.push({ key: "category", label: `Category: ${c?.name ?? sp.category}`, href: removeHref("category") });
  }
  if (sp.brand) {
    const names = sp.brand
      .split(",")
      .map((slug) => brands.find((b) => b.slug === slug)?.name ?? slug)
      .join(", ");
    chips.push({ key: "brand", label: `Brand: ${names}`, href: removeHref("brand") });
  }
  if (sp.min || sp.max) chips.push({ key: "price", label: `Price: ${sp.min ? `Rs. ${Number(sp.min).toLocaleString()}` : "Any"} – ${sp.max ? `Rs. ${Number(sp.max).toLocaleString()}` : "Any"}`, href: buildQuery(sp, { min: null, max: null, page: null }) });
  if (sp.stock === "in") chips.push({ key: "stock", label: "In stock only", href: removeHref("stock") });
  if (sp.warranty) chips.push({ key: "warranty", label: `Warranty: ${Math.round(Number(sp.warranty) / 12) || 1}+ year${Number(sp.warranty) >= 24 ? "s" : ""}`, href: removeHref("warranty") });
  if (sp.condition) chips.push({ key: "condition", label: `Condition: ${sp.condition}`, href: removeHref("condition") });
  for (const s of specsSelected) {
    const [name, val] = s.split(/:(.+)/);
    chips.push({ key: "spec", label: `${name}: ${val}`, href: removeHref("spec", s) });
  }
  const resetHref = `/products${sp.q ? `?q=${encodeURIComponent(sp.q)}` : ""}`;

  return (
    <div className="grid lg:grid-cols-[264px_1fr] gap-6 lg:gap-8">
      {/* Filters */}
      <aside className="lg:sticky lg:top-24 h-fit">
        <button
          type="button"
          className="lg:hidden w-full btn btn-ghost justify-between mb-3"
          aria-expanded={open}
          aria-controls="catalog-filters"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal size={16} /> Filters
            {activeCount > 0 && <span className="grid place-items-center min-w-5 h-5 px-1 rounded-full bg-accent text-white text-[11px] font-bold">{activeCount}</span>}
          </span>
          <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>

        <form
          id="catalog-filters"
          method="get"
          action="/products"
          className={`card p-5 space-y-5 ${open ? "block" : "hidden lg:block"}`}
        >
          {sp.q && <input type="hidden" name="q" value={sp.q} />}
          {sort && <input type="hidden" name="sort" value={sort} />}
          {view === "list" && <input type="hidden" name="view" value="list" />}

          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-ink">Filters</h2>
            {activeCount > 0 && <Link href={resetHref} className="text-xs font-medium text-accent hover:underline">Clear all</Link>}
          </div>

          <div>
            <label className="label" htmlFor="f-category">Category</label>
            <select id="f-category" name="category" defaultValue={sp.category ?? ""} className="input">
              <option value="">All categories</option>
              {cats.map((c) => (
                <optgroup key={c.id} label={c.name}>
                  <option value={c.slug}>All {c.name}</option>
                  {c.children
                    .filter((k) => k.product_count > 0)
                    .map((k) => (
                      <option key={k.id} value={k.slug}>
                        {k.name} ({k.product_count})
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="f-brand">Brand</label>
            <select id="f-brand" name="brand" defaultValue={sp.brand ?? ""} className="input">
              <option value="">All brands</option>
              {brands
                .filter((b) => b.product_count > 0)
                .map((b) => (
                  <option key={b.id} value={b.slug}>
                    {b.name} ({b.product_count})
                  </option>
                ))}
            </select>
          </div>

          <fieldset>
            <legend className="label">Price (LKR)</legend>
            <div className="grid grid-cols-2 gap-2">
              <input name="min" type="number" min={0} placeholder="Min" defaultValue={sp.min ?? ""} className="input" aria-label="Minimum price" />
              <input name="max" type="number" min={0} placeholder="Max" defaultValue={sp.max ?? ""} className="input" aria-label="Maximum price" />
            </div>
          </fieldset>

          {specGroups.length > 0 && (
            <div className="space-y-4 border-t border-line pt-4">
              {specGroups.map((g) => (
                <fieldset key={g.name}>
                  <legend className="label">{g.name}</legend>
                  <div className="grid gap-2">
                    {g.values.map((v) => {
                      const key = `${g.name}:${v.value}`;
                      return (
                        <label key={v.value} className="flex items-start justify-between gap-3 text-sm text-ink cursor-pointer">
                          <span className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              name="spec"
                              value={key}
                              defaultChecked={specsSelected.includes(key)}
                              className="mt-0.5 w-4 h-4 accent-[var(--accent)] shrink-0"
                            />
                            <span className="break-words">{v.value}</span>
                          </span>
                          <span className="text-xs text-mute tabular-nums shrink-0">{v.count}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div>
              <label className="label" htmlFor="f-warranty">Warranty</label>
              <select id="f-warranty" name="warranty" defaultValue={sp.warranty ?? ""} className="input">
                <option value="">Any</option>
                <option value="12">1 yr +</option>
                <option value="24">2 yrs +</option>
                <option value="36">3 yrs +</option>
                <option value="60">5 yrs +</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="f-condition">Condition</label>
              <select id="f-condition" name="condition" defaultValue={sp.condition ?? ""} className="input">
                <option value="">Any</option>
                <option value="new">New</option>
                <option value="refurbished">Refurbished</option>
                <option value="used">Used</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer border-t border-line pt-4">
            <input type="checkbox" name="stock" value="in" defaultChecked={sp.stock === "in"} className="w-4 h-4 accent-[var(--accent)]" />
            In stock only
          </label>

          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn btn-primary flex-1">Apply</button>
            <Link href={resetHref} className="btn btn-ghost">Reset</Link>
          </div>
        </form>
      </aside>

      {/* Results */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-sm text-mute">
            <span className="font-semibold text-ink">{total}</span> product{total === 1 ? "" : "s"}
            {pending && <span className="ml-2 text-xs">Updating…</span>}
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <label htmlFor="sort" className="text-sm text-mute hidden sm:inline">Sort by</label>
            <select
              id="sort"
              className="input w-auto min-w-[170px] py-2"
              value={sort}
              onChange={(e) => push({ sort: e.target.value || null, page: null })}
            >
              <option value="">Newest</option>
              <option value="popular">Best selling</option>
              <option value="rating">Highest rated</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="discount">Biggest discount</option>
              <option value="name">Name A–Z</option>
            </select>
            <div className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Layout">
              <button
                type="button"
                onClick={() => push({ view: null, page: null })}
                aria-pressed={view === "grid"}
                aria-label="Grid view"
                title="Grid view"
                className={`grid place-items-center w-9 h-9 rounded-md transition ${view === "grid" ? "bg-accent text-white" : "text-mute hover:text-ink hover:bg-card2"}`}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                onClick={() => push({ view: "list", page: null })}
                aria-pressed={view === "list"}
                aria-label="List view"
                title="List view"
                className={`grid place-items-center w-9 h-9 rounded-md transition ${view === "list" ? "bg-accent text-white" : "text-mute hover:text-ink hover:bg-card2"}`}
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </div>

        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-5">
            {chips.map((c) => (
              <Link
                key={`${c.key}-${c.label}`}
                href={c.href}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface pl-3 pr-2 py-1 text-xs font-medium text-ink hover:border-accent/50 hover:text-accent transition"
              >
                {c.label}
                <X size={13} className="text-mute" />
              </Link>
            ))}
            <Link href={resetHref} className="text-xs font-medium text-accent hover:underline ml-1">Clear all</Link>
          </div>
        )}

        <div className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>{children}</div>
      </div>
    </div>
  );
}
