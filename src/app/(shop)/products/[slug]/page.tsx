import Link from "next/link";
import { notFound } from "next/navigation";
import { Truck, ShieldCheck, Store, RotateCcw, CheckCircle2 } from "lucide-react";
import { getProductBySlug } from "@/lib/catalog";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { wishlists } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { Breadcrumbs, Price, StockBadge, Rating, SpecTable, ProductGrid, ProductVisual, Warranty } from "@/components/common";
import { Gallery, PurchasePanel, WishlistButton, CompareToggle, ReviewForm } from "@/components/client";
import { fmtDate, label, COMPANY } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await getProductBySlug((await params).slug);
  if (!r) return { title: "Product" };
  const p = r.product;
  return {
    title: p.name,
    description: (p.description ?? `${p.name} available at Stravix Gear with genuine warranty and islandwide delivery.`).slice(0, 160),
    openGraph: {
      title: p.name,
      description: (p.description ?? "").slice(0, 160),
      images: p.image ? [{ url: p.image }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await getProductBySlug(slug);
  if (!r || r.product.status !== "published") notFound();
  const { product: p, images, specs, stores, reviews, related } = r;
  const s = await getSession();
  const wishedRows = s
    ? await db
        .select({ id: wishlists.productId })
        .from(wishlists)
        .where(and(eq(wishlists.userId, s.id), inArray(wishlists.productId, [p.id, ...related.map((x) => x.id)])))
    : [];
  const wishedIds = wishedRows.map((x) => x.id);
  const wished = wishedIds.includes(p.id);
  const avg = reviews.length ? reviews.reduce((sum, x) => sum + x.rating, 0) / reviews.length : p.rating;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    category: p.category ?? undefined,
    description: p.description ?? undefined,
    image: images.map((i) => i.image_url),
    aggregateRating:
      p.review_count > 0 ? { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.review_count } : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "LKR",
      price: p.price,
      availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `/products/${p.slug}`,
    },
  };

  return (
    <div className="container-x pb-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Breadcrumbs
        items={[
          ["Products", "/products"],
          ...(p.category ? [[p.category, `/products?category=${p.category_slug}`] as [string, string]] : []),
          [p.name],
        ]}
      />

      <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
        <Gallery images={images.map((image) => ({ ...image, alt_text: image.alt_text || p.name }))}>
          <div className="card overflow-hidden aspect-square">
            <ProductVisual slug={p.category_slug} size={120} message="Official model image not verified" />
          </div>
        </Gallery>

        <div className="space-y-5 min-w-0">
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
              {p.verification_status !== "verified" && (
                <span className="badge !border-warn/40 !text-warn !bg-warn/10">Manufacturer verification required</span>
              )}
              {p.image_status !== "verified" && (
                <span className="badge !border-warn/40 !text-warn !bg-warn/10">Image verification required</span>
              )}
              {p.brand && (
                <Link href={`/products?brand=${p.brand_slug}`} className="font-semibold text-accent hover:text-accent-hover">
                  {p.brand}
                </Link>
              )}
              {p.category && (
                <span className="text-mute">
                  {p.brand && <span aria-hidden="true" className="mr-3 text-line">|</span>}
                  <Link href={`/products?category=${p.category_slug}`} className="hover:text-accent transition-colors">{p.category}</Link>
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-2 leading-tight">{p.name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-mute">
              {p.model_number && <span>Model: <span className="text-ink font-medium">{p.model_number}</span></span>}
              <span>SKU: <span className="text-ink font-medium">{p.sku}</span></span>
              <span className="badge">{label(p.condition)}</span>
              {p.review_count > 0 && (
                <a href="#reviews" className="inline-flex items-center gap-1.5 hover:text-accent transition-colors">
                  <Rating value={p.rating} count={p.review_count} />
                </a>
              )}
            </div>
          </div>

          <div className="py-1">
            <Price price={p.price} original={p.original_price} size="lg" />
            <div className="flex flex-wrap items-center gap-4 mt-3">
              <StockBadge stock={p.stock} />
              <Warranty months={p.warranty_months} />
            </div>
          </div>

          <PurchasePanel productId={p.id} stock={p.stock} />

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <WishlistButton productId={p.id} initial={wished} />
              <span className="text-sm text-mute">Save to wishlist</span>
            </div>
            <span className="hidden sm:block w-px h-5 bg-line" />
            <CompareToggle productId={p.id} category={p.category_slug ?? ""} className="text-sm" />
          </div>

          <div className="card p-4 sm:p-5 grid gap-3.5 text-sm">
            <div className="flex gap-3">
              <Store size={18} className="text-accent shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-ink">Showroom &amp; warehouse availability</p>
                {stores.length > 0 ? (
                  <ul className="text-mute mt-1 space-y-0.5">
                    {stores.map((st) => (
                      <li key={st.name} className="flex flex-wrap gap-x-2">
                        <span>{st.name}:</span>
                        <span className={st.available > 0 ? "text-ok font-medium" : "text-bad font-medium"}>
                          {st.available > 0 ? `${st.available} available` : "Out of stock"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-mute mt-1">Contact us to confirm stock at your nearest store.</p>
                )}
              </div>
            </div>
            <div className="flex gap-3">
              <Truck size={18} className="text-accent shrink-0 mt-0.5" />
              <p className="text-mute">Islandwide delivery in 1–4 working days. Free over Rs. 50,000. Click &amp; Collect available.</p>
            </div>
            <div className="flex gap-3">
              <RotateCcw size={18} className="text-accent shrink-0 mt-0.5" />
              <p className="text-mute">
                Returns accepted within 7 days of delivery for unused items in original packaging.{" "}
                <Link href="/policies/return" className="text-accent hover:underline">Read policy</Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8 lg:gap-10 mt-14">
        <section className="lg:col-span-2 space-y-10 min-w-0">
          <div>
            <h2 className="text-xl font-bold mb-4">Technical specifications</h2>
            <SpecTable specs={specs.map((x) => ({ name: x.name, value: x.value }))} />
          </div>

          <div>
            <h2 className="text-xl font-bold mb-3">Description</h2>
            <p className="text-mute text-sm leading-relaxed whitespace-pre-line">{p.description || "No description available for this product."}</p>
          </div>

          <div id="reviews" className="scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-xl font-bold">Customer reviews {reviews.length > 0 && <span className="text-mute font-medium text-base">({reviews.length})</span>}</h2>
              {reviews.length > 0 && (
                <div className="flex items-center gap-2 text-sm text-mute">
                  <Rating value={avg} /> <span>{avg.toFixed(1)} out of 5</span>
                </div>
              )}
            </div>
            {reviews.length ? (
              <div className="grid gap-3">
                {reviews.map((rv) => (
                  <article key={rv.id} className="card p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-sm text-ink flex items-center gap-2">
                        {rv.full_name}
                        <span className="badge !text-ok !border-ok/30 !bg-ok/10"><CheckCircle2 size={11} /> Verified buyer</span>
                      </span>
                      <span className="text-xs text-mute">{fmtDate(rv.created_at)}</span>
                    </div>
                    <div className="mt-2"><Rating value={rv.rating} /></div>
                    <p className="text-sm text-mute mt-2.5 leading-relaxed">{rv.review_text}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm text-mute">No reviews yet. Verified buyers can share their experience below.</p>
            )}
            {s ? (
              <ReviewForm slug={p.slug} />
            ) : (
              <p className="text-xs text-mute mt-4">
                <Link className="text-accent font-medium hover:underline" href={`/login?next=/products/${p.slug}`}>Sign in</Link> to review products you have purchased.
              </p>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="card p-5">
            <h3 className="font-semibold mb-2 flex items-center gap-2"><ShieldCheck size={16} className="text-accent" /> Warranty information</h3>
            <p className="text-sm text-mute leading-relaxed">
              <span className="font-medium text-ink">{p.warranty_months} months</span> warranty. {p.warranty_terms || "Covers manufacturing defects under normal use. Keep your invoice and packaging for claims."}
            </p>
            <Link href="/policies/warranty" className="text-xs font-medium text-accent mt-2.5 inline-block hover:underline">Read warranty policy</Link>
          </div>
          <div className="card p-5">
            <h3 className="font-semibold mb-2 flex items-center gap-2"><Truck size={16} className="text-accent" /> Delivery information</h3>
            <p className="text-sm text-mute leading-relaxed">
              Rs. 450 flat delivery fee, free on orders over Rs. 50,000. Pick up from our showroom at {COMPANY.address}.
            </p>
            <Link href="/policies/shipping" className="text-xs font-medium text-accent mt-2.5 inline-block hover:underline">Delivery policy</Link>
          </div>
          <div className="card p-5">
            <h3 className="font-semibold mb-2">Need help deciding?</h3>
            <p className="text-sm text-mute leading-relaxed">Our team can confirm compatibility with your existing parts before you order.</p>
            <Link href="/contact" className="btn btn-ghost btn-sm mt-3">Contact our team</Link>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <div className="flex items-end justify-between gap-3 mb-5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Related products</h2>
            {p.category_slug && (
              <Link href={`/products?category=${p.category_slug}`} className="text-sm font-medium text-accent hover:text-accent-hover">View category</Link>
            )}
          </div>
          <ProductGrid items={related} wished={wishedIds} />
        </section>
      )}
    </div>
  );
}
