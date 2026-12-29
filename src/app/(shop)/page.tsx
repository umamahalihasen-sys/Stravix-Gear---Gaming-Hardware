import Link from "next/link";
import {
  ShieldCheck,
  Truck,
  BadgeCheck,
  Store,
  Cpu,
  ChevronRight,
  ArrowRight,
  Wrench,
  Star,
  Clock,
  CreditCard,
} from "lucide-react";
import { listProducts, getCategoryTree, getBrands, q } from "@/lib/catalog";
import { getSession } from "@/lib/auth";
import { ProductGrid, SectionHead, Rating, CategoryIcon } from "@/components/common";
import { NewsletterForm, SafeImage } from "@/components/client";
import { Hero3DShowcase } from "@/components/three/hero-showcase";
import { sql, eq } from "drizzle-orm";
import { db } from "@/db";
import { wishlists } from "@/db/schema";
import { lkr } from "@/lib/utils";

const PC_CATEGORIES = [
  { slug: "gaming-pcs", label: "Gaming PCs", blurb: "Ready-to-play rigs tuned for 1080p, 1440p and 4K." },
  { slug: "workstations", label: "Creator workstations", blurb: "High-core builds for editing, rendering and CAD." },
  { slug: "office-pcs", label: "Home & office PCs", blurb: "Quiet, reliable systems for everyday work." },
  { slug: "mini-pcs", label: "Mini PCs", blurb: "Compact footprints with full desktop performance." },
];

export default async function HomePage() {
  const s = await getSession();
  const [featured, fresh, best, offers, cats, brands, reviews, wished, pcStats] = await Promise.all([
    listProducts({ featured: true, pageSize: 8, sort: "popular" }),
    listProducts({ pageSize: 4, sort: "newest" }),
    listProducts({ pageSize: 4, sort: "popular" }),
    listProducts({ onSale: true, pageSize: 4, sort: "discount" }),
    getCategoryTree(),
    getBrands(),
    q<{ rating: number; review_text: string; full_name: string; product: string; slug: string }>(sql`
      select r.rating, r.review_text, u.full_name, p.name as product, p.slug
      from product_reviews r
      join users u on u.id = r.user_id
      join products p on p.id = r.product_id
      where r.status = 'published' and r.review_text is not null
      order by r.created_at desc
      limit 3
    `),
    s ? db.select({ id: wishlists.productId }).from(wishlists).where(eq(wishlists.userId, s.id)) : Promise.resolve([]),
    q<{ slug: string; count: number; min: number | null }>(sql`
      with recursive descendants as (
        select c.slug as root_slug, c.id as category_id
        from categories c
        where c.slug in (${sql.join(PC_CATEGORIES.map((category) => sql`${category.slug}`), sql`, `)})
        union all
        select d.root_slug, child.id
        from categories child
        join descendants d on child.parent_id = d.category_id
      )
      select d.root_slug as slug, count(distinct p.id)::int as count, min(p.selling_price)::float as min
      from descendants d
      left join products p on p.category_id = d.category_id and p.deleted_at is null and p.status = 'published'
      group by d.root_slug
    `),
  ]);
  const pcStatsBySlug = new Map(pcStats.map((category) => [category.slug, category]));
  const pcCollections = PC_CATEGORIES.map((category) => ({
    ...category,
    count: pcStatsBySlug.get(category.slug)?.count ?? 0,
    from: pcStatsBySlug.get(category.slug)?.min ?? null,
  }));
  const w = wished.map((x) => x.id);
  const topCats = cats.filter((c) => c.product_count > 0).slice(0, 6);
  const topBrands = brands.filter((b) => b.product_count > 0).slice(0, 10);
  const featuredItems = featured.items;

  return (
    <div>
      {/* Hero */}
      <section className="bg-surface border-b border-line overflow-hidden">
        <div className="container-x py-10 sm:py-16 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 xl:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent/10 text-accent px-3.5 py-1.5 text-xs font-semibold">
              <BadgeCheck size={14} />
              Genuine hardware · Sri Lanka
            </span>
            <h1 className="mt-5 text-[34px] leading-[1.1] sm:text-5xl lg:text-[54px] font-bold text-ink tracking-tight">
              Gaming hardware,
              <br className="hidden sm:block" /> built for serious play.
            </h1>
            <p className="mt-5 max-w-xl text-mute text-base sm:text-lg leading-relaxed">
              Genuine graphics cards, processors, peripherals and custom-built systems — with live showroom stock, official warranty and islandwide delivery.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/products" className="btn btn-primary px-6">
                Shop Now <ArrowRight size={16} />
              </Link>
              <Link href="/pc-builder" className="btn btn-ghost px-6">
                <Wrench size={16} /> Build Your PC
              </Link>
            </div>
            <ul className="mt-8 grid sm:grid-cols-3 gap-3 text-sm text-mute max-w-xl">
              <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-accent shrink-0" /> Official warranty</li>
              <li className="flex items-center gap-2"><Truck size={16} className="text-accent shrink-0" /> Free delivery over Rs. 50,000</li>
              <li className="flex items-center gap-2"><Clock size={16} className="text-accent shrink-0" /> Click &amp; Collect in 2 hours</li>
            </ul>
          </div>
          <div className="lg:col-span-6">
            <div className="relative">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-line shadow-xl bg-gradient-to-br from-[#eef4ff] via-[#f8fafc] to-[#e2e8f0]">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(255,255,255,0.95),transparent_55%),radial-gradient(ellipse_at_80%_80%,rgba(37,99,235,0.14),transparent_55%)]" />
                <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:20px_20px]" />
                <div className="pointer-events-none absolute left-1/2 bottom-[7%] h-[9%] w-[44%] -translate-x-1/2 rounded-[50%] bg-slate-900/25 blur-2xl" />
                <Hero3DShowcase className="absolute inset-0" priority />
              </div>
              <div className="hidden sm:flex absolute -bottom-5 left-5 lg:left-6 items-center gap-3 rounded-xl bg-surface border border-line shadow-lg px-4 py-3">
                <span className="grid place-items-center w-9 h-9 rounded-lg bg-ok/10 text-ok"><BadgeCheck size={18} /></span>
                <div>
                  <p className="text-sm font-semibold text-ink leading-tight">Authorised products</p>
                  <p className="text-xs text-mute">Sourced from official distributors</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container-x pt-14 sm:pt-16">
        <SectionHead title="Shop by category" sub="Everything you need for a new build or an upgrade." href="/categories" cta="All categories" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {topCats.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              className="card card-hover p-4 sm:p-5 flex flex-col items-start gap-3 group"
            >
              <span className="grid place-items-center w-11 h-11 rounded-xl bg-accent/10 text-accent transition group-hover:bg-accent group-hover:text-white">
                <CategoryIcon slug={c.slug} size={22} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-snug text-ink group-hover:text-accent transition-colors">{c.name}</span>
                <span className="block text-xs text-mute mt-1">{c.product_count} product{c.product_count === 1 ? "" : "s"}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="container-x pt-16 sm:pt-20">
        <SectionHead title="Featured products" sub="Hand-picked by our hardware team." href="/products?sort=popular" cta="View all products" />
        <ProductGrid items={featuredItems} wished={w} />
      </section>

      {/* Gaming PC collections + builder CTA */}
      <section className="mt-16 sm:mt-20 bg-[#0B1220] text-slate-100">
        <div className="container-x py-14 sm:py-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-blue-300 bg-white/5 border border-white/10 rounded-full px-3 py-1">
                <Cpu size={13} /> Complete systems
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3 text-white">Gaming PCs &amp; custom builds</h2>
              <p className="text-sm sm:text-base text-slate-300 mt-2 leading-relaxed">
                Choose a pre-configured system from our showroom, or configure every part yourself. Every custom build is checked against real socket, memory, clearance and power specifications.
              </p>
            </div>
            <Link href="/pc-builder" className="btn btn-primary shrink-0">
              Build your own PC <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {pcCollections.map((c) => (
              <Link
                key={c.slug}
                href={`/products?category=${c.slug}`}
                className="group rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] hover:border-blue-400/40 p-5 flex flex-col transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-white leading-snug">{c.label}</h3>
                  <ChevronRight size={16} className="text-slate-400 group-hover:text-blue-300 group-hover:translate-x-0.5 transition shrink-0 mt-0.5" />
                </div>
                <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed flex-1">{c.blurb}</p>
                <p className="text-xs text-slate-300 mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <span>{c.count} model{c.count === 1 ? "" : "s"}</span>
                  {c.from != null && <span className="font-semibold text-white tabular-nums">From {lkr(c.from)}</span>}
                </p>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-300">
            {["Socket & chipset checks", "DDR4 / DDR5 matching", "GPU & cooler clearance", "PSU wattage & connectors", "Save & share builds"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5"><ShieldCheck size={14} className="text-blue-300" /> {t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <section className="container-x pt-16 sm:pt-20">
        <SectionHead title="New arrivals" sub="The latest hardware to land in our showroom and warehouse." href="/products?sort=newest" cta="See what's new" />
        <ProductGrid items={fresh.items} wished={w} />
      </section>

      {/* Best sellers */}
      <section className="container-x pt-16 sm:pt-20">
        <SectionHead title="Best sellers" sub="Most purchased by our customers this season." href="/products?sort=popular" cta="Browse best sellers" />
        <ProductGrid items={best.items} wished={w} />
      </section>

      {/* Special offers */}
      <section className="container-x pt-16 sm:pt-20">
        <SectionHead title="Special offers" sub="Limited-time price drops on genuine hardware." href="/deals" cta="All deals" />
        <ProductGrid items={offers.items} wished={w} />
      </section>

      {/* Brands */}
      <section className="container-x pt-16 sm:pt-20">
        <SectionHead title="Featured brands" sub="Authorised products from the world's leading hardware makers." href="/brands" cta="All brands" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {topBrands.map((b) => (
            <Link
              key={b.id}
              href={`/products?brand=${b.slug}`}
              className="card card-hover px-4 py-5 flex items-center gap-3 group"
            >
              <span className="relative grid place-items-center w-10 h-10 rounded-lg bg-card2 overflow-hidden shrink-0">
                {b.logo_url ? (
                  <SafeImage
                    src={b.logo_url}
                    alt=""
                    className="object-contain p-1.5"
                    sizes="40px"
                    fallback={<span className="font-display text-sm font-bold text-accent">{b.name.slice(0, 2).toUpperCase()}</span>}
                  />
                ) : (
                  <span className="font-display text-sm font-bold text-accent">{b.name.slice(0, 2).toUpperCase()}</span>
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink truncate group-hover:text-accent transition-colors">{b.name}</span>
                <span className="block text-xs text-mute">{b.product_count} product{b.product_count === 1 ? "" : "s"}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Reviews */}
      {reviews.length > 0 && (
        <section className="container-x pt-16 sm:pt-20">
          <SectionHead title="What our customers say" sub="Reviews from verified Stravix Gear buyers." href="/products?sort=rating" cta="Top rated products" />
          <div className="grid md:grid-cols-3 gap-4 sm:gap-5">
            {reviews.map((r, i) => (
              <figure key={i} className="card p-5 sm:p-6 flex flex-col min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <Rating value={r.rating} />
                  <span className="badge !text-ok !border-ok/30 !bg-ok/10">Verified buyer</span>
                </div>
                <blockquote className="text-sm text-ink/90 flex-1 leading-relaxed mt-4">&ldquo;{r.review_text}&rdquo;</blockquote>
                <figcaption className="text-sm pt-4 mt-4 border-t border-line">
                  <span className="font-semibold text-ink">{r.full_name}</span>
                  <Link href={`/products/${r.slug}`} className="block text-xs text-mute hover:text-accent mt-0.5 truncate transition-colors">
                    Purchased: {r.product}
                  </Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Newsletter */}
      <section className="container-x pt-16 sm:pt-20">
        <div className="card p-6 sm:p-10 bg-gradient-to-br from-accent/[0.07] via-surface to-surface grid lg:grid-cols-2 gap-6 items-center">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">Get new arrivals and deals first</h2>
            <p className="text-sm text-mute mt-2 leading-relaxed max-w-lg">
              Join our newsletter for restock alerts, seasonal promotions and practical PC building advice. No spam — unsubscribe anytime.
            </p>
          </div>
          <div className="lg:justify-self-end w-full lg:max-w-md">
            <NewsletterForm />
            <p className="text-xs text-mute mt-2 flex items-center gap-1.5"><ShieldCheck size={13} className="text-ok" /> We only use your email for store updates.</p>
          </div>
        </div>
      </section>

      {/* Store strip */}
      <section className="container-x pt-10">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-mute">
          <p className="flex items-center gap-2"><Store size={16} className="text-accent shrink-0" /> Visit our Colombo showroom or order online with islandwide delivery.</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/store-location" className="text-accent font-medium hover:text-accent-hover inline-flex items-center gap-1">Store location <ChevronRight size={14} /></Link>
            <Link href="/contact" className="text-accent font-medium hover:text-accent-hover inline-flex items-center gap-1">Contact us <ChevronRight size={14} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
