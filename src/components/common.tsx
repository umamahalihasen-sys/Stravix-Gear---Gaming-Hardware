import Link from "next/link";
import type { ReactNode } from "react";
import {
  Cpu,
  HardDrive,
  MemoryStick,
  Monitor,
  Keyboard,
  Mouse,
  Headphones,
  Router,
  Fan,
  Zap,
  Box,
  Speaker,
  Network,
  CircuitBoard,
  Gamepad2,
  Laptop,
  Star,
  ChevronRight,
  ShieldCheck,
  PackageOpen,
  AlertTriangle,
  ChevronLeft,
  MonitorPlay,
} from "lucide-react";
import { lkr, discountPct, label } from "@/lib/utils";
import type { ProductCard as PC } from "@/lib/catalog";
import { sampleProductImage } from "@/lib/demo-product-images";
import { AddToCart, WishlistButton, CompareToggle, SafeImage } from "./client";

export function iconFor(slug = "") {
  if (/intel|ryzen|processors/.test(slug)) return Cpu;
  if (/geforce|radeon|graphics/.test(slug)) return MonitorPlay;
  if (/^mb-|motherboard/.test(slug)) return CircuitBoard;
  if (/ddr|ram/.test(slug)) return MemoryStick;
  if (/ssd|hdd|storage/.test(slug)) return HardDrive;
  if (/psu|power/.test(slug)) return Zap;
  if (/case|computer-cases/.test(slug)) return Box;
  if (/cool|fan/.test(slug)) return Fan;
  if (/monitor/.test(slug)) return Monitor;
  if (/keyboard/.test(slug)) return Keyboard;
  if (/mice|mouse/.test(slug)) return Mouse;
  if (/headset/.test(slug)) return Headphones;
  if (/speaker/.test(slug)) return Speaker;
  if (/rout|switch|access|network/.test(slug)) return slug.includes("rout") ? Router : Network;
  if (/mini-pc/.test(slug)) return Laptop;
  return Gamepad2;
}

export function CategoryIcon({
  slug,
  size = 24,
  strokeWidth = 1.6,
  className = "",
}: {
  slug?: string | null;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const s = slug ?? "";
  if (/intel|ryzen|processors/.test(s)) return <Cpu size={size} strokeWidth={strokeWidth} className={className} />;
  if (/geforce|radeon|graphics/.test(s)) return <MonitorPlay size={size} strokeWidth={strokeWidth} className={className} />;
  if (/^mb-|motherboard/.test(s)) return <CircuitBoard size={size} strokeWidth={strokeWidth} className={className} />;
  if (/ddr|ram/.test(s)) return <MemoryStick size={size} strokeWidth={strokeWidth} className={className} />;
  if (/ssd|hdd|storage/.test(s)) return <HardDrive size={size} strokeWidth={strokeWidth} className={className} />;
  if (/psu|power/.test(s)) return <Zap size={size} strokeWidth={strokeWidth} className={className} />;
  if (/case|computer-cases/.test(s)) return <Box size={size} strokeWidth={strokeWidth} className={className} />;
  if (/cool|fan/.test(s)) return <Fan size={size} strokeWidth={strokeWidth} className={className} />;
  if (/monitor/.test(s)) return <Monitor size={size} strokeWidth={strokeWidth} className={className} />;
  if (/keyboard/.test(s)) return <Keyboard size={size} strokeWidth={strokeWidth} className={className} />;
  if (/mice|mouse/.test(s)) return <Mouse size={size} strokeWidth={strokeWidth} className={className} />;
  if (/headset/.test(s)) return <Headphones size={size} strokeWidth={strokeWidth} className={className} />;
  if (/speaker/.test(s)) return <Speaker size={size} strokeWidth={strokeWidth} className={className} />;
  if (/rout/.test(s)) return <Router size={size} strokeWidth={strokeWidth} className={className} />;
  if (/switch|access|network/.test(s)) return <Network size={size} strokeWidth={strokeWidth} className={className} />;
  if (/mini-pc/.test(s)) return <Laptop size={size} strokeWidth={strokeWidth} className={className} />;
  return <Gamepad2 size={size} strokeWidth={strokeWidth} className={className} />;
}

export function ProductVisual({
  slug,
  size = 56,
  className = "",
  message,
}: {
  slug?: string | null;
  size?: number;
  className?: string;
  message?: string;
}) {
  return (
    <div
      className={`relative w-full h-full grid place-items-center overflow-hidden bg-card2 ${className}`}
      role={message ? "img" : undefined}
      aria-label={message}
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <CategoryIcon slug={slug} size={size} strokeWidth={1.3} className="text-accent/70" />
        {message && <span className="text-xs text-mute">{message}</span>}
      </div>
    </div>
  );
}

export function Price({ price, original, size = "md" }: { price: number; original?: number | null; size?: "md" | "lg" }) {
  const d = discountPct(price, original);
  return (
    <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
      <span className={`font-semibold tracking-tight text-ink tabular-nums ${size === "lg" ? "text-3xl" : "text-base sm:text-[17px]"}`}>
        {lkr(price)}
      </span>
      {d > 0 && (
        <>
          <span className="text-xs text-mute line-through tabular-nums">{lkr(original)}</span>
          <span className="badge !border-ok/30 !text-ok !bg-ok/10">−{d}%</span>
        </>
      )}
    </div>
  );
}

export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-bad">
        <span className="w-1.5 h-1.5 rounded-full bg-bad" />
        Out of stock
      </span>
    );
  }
  if (stock <= 3) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warn">
        <span className="w-1.5 h-1.5 rounded-full bg-warn" />
        Only {stock} left
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ok">
      <span className="w-1.5 h-1.5 rounded-full bg-ok" />
      In stock
    </span>
  );
}

export const Warranty = ({ months }: { months: number }) => (
  <span className="inline-flex items-center gap-1 text-xs text-mute">
    <ShieldCheck size={13} className="text-accent" />
    {months >= 12 && months % 12 === 0 ? `${months / 12} yr` : `${months} mo`} warranty
  </span>
);

export function Rating({ value, count, size = 13 }: { value: number; count?: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-mute" aria-label={`Rated ${value} out of 5`}>
      <span className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} size={size} className={i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
        ))}
      </span>
      {count != null && <span>({count})</span>}
    </span>
  );
}

export function ProductCard({ p, wished = false, layout = "grid", animationDelay = 0 }: { p: PC; wished?: boolean; layout?: "grid" | "list"; animationDelay?: number }) {
  const disc = discountPct(p.price, p.original_price);
  const imageAlt = sampleProductImage(p.sku) || p.image?.startsWith("https://images.unsplash.com/")
    ? `Illustrative ${p.category?.toLowerCase() ?? "hardware"} image; not the exact product model`
    : p.name;
  const badges = (
    <>
      {p.verification_status !== "verified" && (
        <span className="badge !border-warn/40 !text-warn !bg-warn/10 badge-animate">Specs pending</span>
      )}
      {p.image_status !== "verified" && (
        <span className="badge !border-warn/40 !text-warn !bg-warn/10 badge-animate">Photo review</span>
      )}
      {p.condition !== "new" && <span className="badge !bg-amber-500 !text-white !border-0 badge-animate">{label(p.condition)}</span>}
      {disc > 0 && <span className="badge !bg-accent !text-white !border-0 badge-animate">−{disc}%</span>}
    </>
  );

  if (layout === "list") {
    return (
      <article 
        className="card card-hover overflow-hidden grid sm:grid-cols-[220px_1fr] group card-entrance"
        style={{ animationDelay: `${animationDelay * 50}ms` }}
      >
        <div className="relative aspect-[16/9] sm:aspect-auto sm:min-h-[210px] bg-gradient-to-b from-white to-[#E8ECF1] overflow-hidden product-image-zoom">
          <Link href={`/products/${p.slug}`} className="block w-full h-full relative" aria-label={p.name}>
            {p.image ? (
              <SafeImage
                src={p.image}
                alt={imageAlt}
                sizes="(max-width: 640px) 100vw, 220px"
                className="object-contain p-4 transition-transform duration-300"
                fallback={<ProductVisual slug={p.category_slug} message="Image unavailable" />}
              />
            ) : (
              <ProductVisual slug={p.category_slug} message="Image unavailable" />
            )}
          </Link>
          <WishlistButton productId={p.id} initial={wished} className="absolute top-2.5 right-2.5" />
          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1 max-w-[70%]">{badges}</div>
        </div>
        <div className="p-4 sm:p-5 flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mute">
            {p.brand && <span className="font-medium text-ink">{p.brand}</span>}
            {p.category && <><span aria-hidden="true">/</span><span>{p.category}</span></>}
            {p.model_number && <><span aria-hidden="true">·</span><span className="mono">{p.model_number}</span></>}
          </div>
          <Link href={`/products/${p.slug}`} className="font-semibold text-base leading-snug hover:text-accent">
            {p.name}
          </Link>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {p.review_count > 0 ? <Rating value={p.rating} count={p.review_count} /> : <span className="text-xs text-mute">No reviews yet</span>}
            <StockBadge stock={p.stock} />
            <Warranty months={p.warranty_months} />
          </div>
          <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-3">
            <Price price={p.price} original={p.original_price} />
            <div className="flex items-center gap-3">
              <CompareToggle productId={p.id} category={p.category_slug ?? ""} />
              <AddToCart productId={p.id} disabled={p.stock <= 0} className="btn btn-primary btn-sm" />
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article 
      className="card card-hover flex flex-col overflow-hidden group card-entrance"
      style={{ animationDelay: `${animationDelay * 50}ms` }}
    >
      <div className="relative aspect-[4/3] bg-gradient-to-b from-white to-[#E8ECF1] overflow-hidden product-image-zoom">
        <Link href={`/products/${p.slug}`} className="block w-full h-full relative" aria-label={p.name}>
          {p.image ? (
            <SafeImage
              src={p.image}
              alt={imageAlt}
              className="object-contain p-3 transition-transform duration-300"
              fallback={<ProductVisual slug={p.category_slug} message="Image unavailable" />}
            />
          ) : (
            <ProductVisual slug={p.category_slug} message="Image unavailable" />
          )}
        </Link>
        <WishlistButton productId={p.id} initial={wished} className="absolute top-2.5 right-2.5" />
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1 max-w-[70%]">{badges}</div>
      </div>
      <div className="p-3.5 sm:p-4 flex flex-col gap-2 flex-1">
        <div className="flex justify-between items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-mute truncate">{p.brand ?? p.category ?? "Hardware"}</span>
          {p.stock > 0 && p.stock <= 3 && <span className="text-[11px] text-warn font-medium shrink-0">Only {p.stock} left</span>}
        </div>
        {p.model_number && <p className="text-[11px] mono text-mute -mt-1 truncate">{p.model_number}</p>}
        <Link href={`/products/${p.slug}`} className="font-semibold text-sm leading-snug line-clamp-2 hover:text-accent min-h-[2.5rem]">
          {p.name}
        </Link>
        {p.review_count > 0 ? <Rating value={p.rating} count={p.review_count} /> : <span className="text-xs text-mute">No reviews yet</span>}
        <Price price={p.price} original={p.original_price} />
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <StockBadge stock={p.stock} />
          <Warranty months={p.warranty_months} />
        </div>
        <div className="mt-auto pt-2.5 flex flex-col gap-2">
          <AddToCart productId={p.id} disabled={p.stock <= 0} />
          <div className="flex justify-center">
            <CompareToggle productId={p.id} category={p.category_slug ?? ""} />
          </div>
        </div>
      </div>
    </article>
  );
}

export const ProductGrid = ({
  items,
  wished = [],
  layout = "grid",
}: {
  items: PC[];
  wished?: string[];
  layout?: "grid" | "list";
}) => (
  <div className={layout === "list" ? "grid gap-4" : "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5"}>
    {items.map((p, index) => (
      <ProductCard 
        key={p.id} 
        p={p} 
        wished={wished.includes(p.id)} 
        layout={layout}
        animationDelay={index}
      />
    ))}
  </div>
);

export function Breadcrumbs({ items }: { items: [string, string?][] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-mute py-4">
      <Link href="/" className="hover:text-accent">
        Home
      </Link>
      {items.map(([l, h], i) => (
        <span key={i} className="flex items-center gap-1">
          <ChevronRight size={12} />
          {h ? (
            <Link href={h} className="hover:text-accent">
              {l}
            </Link>
          ) : (
            <span className="text-ink font-medium">{l}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function Pagination({
  page,
  pages,
  base,
  params,
}: {
  page: number;
  pages: number;
  base: string;
  params: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;
  const href = (n: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") sp.set(k, v);
    sp.set("page", String(n));
    return `${base}?${sp}`;
  };
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pages || Math.abs(n - page) <= 1,
  );
  return (
    <nav className="flex justify-center items-center gap-1 mt-8" aria-label="Pagination">
      {page > 1 && (
        <Link className="btn btn-ghost btn-sm" href={href(page - 1)} aria-label="Previous">
          <ChevronLeft size={14} />
        </Link>
      )}
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && n - nums[i - 1] > 1 && <span className="text-mute px-1">…</span>}
          <Link
            href={href(n)}
            aria-current={n === page ? "page" : undefined}
            className={`btn btn-sm ${n === page ? "btn-primary" : "btn-ghost"}`}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pages && (
        <Link className="btn btn-ghost btn-sm" href={href(page + 1)} aria-label="Next">
          <ChevronRight size={14} />
        </Link>
      )}
    </nav>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card p-10 text-center grid place-items-center gap-3">
      <PackageOpen size={38} className="text-mute" />
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="text-sm text-mute max-w-md">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", text, action }: { title?: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card p-10 text-center grid place-items-center gap-3 border-bad/30">
      <AlertTriangle size={38} className="text-bad" />
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="text-sm text-mute max-w-md">{text}</p>}
      {action}
    </div>
  );
}

const TONES: Record<string, string> = {
  paid: "ok",
  delivered: "ok",
  approved: "ok",
  resolved: "ok",
  completed: "ok",
  active: "ok",
  published: "ok",
  verified: "ok",
  compatible: "ok",
  converted: "ok",
  pending: "warn",
  submitted: "warn",
  requested: "warn",
  under_review: "warn",
  open: "warn",
  quoted: "violet",
  sent: "violet",
  answered: "accent",
  draft: "warn",
  warning: "warn",
  verify: "warn",
  cod_pending: "warn",
  reserved: "warn",
  cancelled: "bad",
  failed: "bad",
  rejected: "bad",
  refunded: "bad",
  suspended: "bad",
  incompatible: "bad",
  returned: "bad",
  closed: "mute",
};

export function StatusBadge({ status }: { status: string }) {
  const t = TONES[status] ?? "accent";
  const cls = {
    ok: "!text-ok !border-ok/30 !bg-ok/10",
    warn: "!text-warn !border-warn/30 !bg-warn/10",
    bad: "!text-bad !border-bad/30 !bg-bad/10",
    violet: "!text-violet !border-violet/30 !bg-violet/10",
    accent: "!text-accent !border-accent/30 !bg-accent/10",
    mute: "!text-mute",
  }[t];
  return <span className={`badge ${cls}`}>{label(status)}</span>;
}

export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">{title}</h1>
        {sub && <p className="text-mute text-sm mt-1">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function SectionHead({ title, sub, href, cta = "View all" }: { title: string; sub?: string; href?: string; cta?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div className="max-w-2xl">
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight">{title}</h2>
        {sub && <p className="text-sm text-mute mt-1.5 leading-relaxed">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:text-accent-hover shrink-0">
          {cta}
          <ChevronRight size={15} />
        </Link>
      )}
    </div>
  );
}

export function SpecTable({ specs }: { specs: { name: string; value: string; unit?: string | null }[] }) {
  if (!specs.length) return <p className="text-sm text-mute">No specifications listed.</p>;
  return (
    <dl className="card divide-y divide-line overflow-hidden">
      {specs.map((s) => (
        <div key={s.name} className="grid grid-cols-1 sm:grid-cols-5 gap-1 sm:gap-4 px-4 sm:px-5 py-3 text-sm">
          <dt className="sm:col-span-2 text-mute">{s.name}</dt>
          <dd className="sm:col-span-3 text-ink font-medium break-words">{s.value}{s.unit ? ` ${s.unit}` : ""}</dd>
        </div>
      ))}
    </dl>
  );
}
