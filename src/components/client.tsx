"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  Heart,
  GitCompareArrows,
  ShoppingCart,
  Search,
  Menu,
  X,
  MessageCircle,
  Plus,
  Minus,
  Check,
  Loader2,
  AlertTriangle,
  Info,
  User,
  Cpu,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

/* ───────── API helper ───────── */
export async function api<T = Record<string, unknown>>(
  path: string,
  opts: { method?: string; body?: unknown; form?: FormData; headers?: Record<string, string> } = {},
): Promise<T> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.body) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api/v1/${path}`, {
    method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
    headers: Object.keys(headers).length ? headers : undefined,
    body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(json.error ?? "Request failed");
  return json as T;
}

/* ───────── Toasts ───────── */
type ToastItem = { id: number; msg: string; kind: "ok" | "err" | "info" };
export function toast(msg: string, kind: ToastItem["kind"] = "ok") {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("toast", { detail: { msg, kind } }));
}

export function Toaster() {
  const [list, setList] = useState<ToastItem[]>([]);
  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ msg: string; kind: ToastItem["kind"] }>).detail;
      const id = Date.now() + Math.random();
      setList((l) => [...l.slice(-3), { id, ...d }]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4200);
    };
    window.addEventListener("toast", h);
    return () => window.removeEventListener("toast", h);
  }, []);
  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0 z-[100] flex flex-col gap-2 w-[92vw] max-w-sm"
      role="status"
      aria-live="polite"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className="fade-up card px-4 py-3 text-sm flex gap-2 items-start shadow-lg"
          style={{ borderColor: t.kind === "err" ? "#dc2626" : t.kind === "ok" ? "#16a34a" : undefined }}
        >
          {t.kind === "err" ? (
            <AlertTriangle size={16} className="text-bad mt-0.5 shrink-0" />
          ) : t.kind === "ok" ? (
            <Check size={16} className="text-ok mt-0.5 shrink-0" />
          ) : (
            <Info size={16} className="text-accent mt-0.5 shrink-0" />
          )}
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

/* ───────── Modal / Confirm ───────── */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", h);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`card w-full ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[90vh] overflow-auto p-5 fade-up shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="text-mute hover:text-ink p-1.5 rounded-md hover:bg-card2">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Button that opens a confirmation dialog, then runs an async action and refreshes. */
export function ActionButton({
  children,
  action,
  confirm,
  className = "btn btn-ghost btn-sm",
  success,
  refresh = true,
  onDone,
}: {
  children: ReactNode;
  action: () => Promise<unknown>;
  confirm?: string;
  className?: string;
  success?: string;
  refresh?: boolean;
  onDone?: (r: unknown) => void;
}) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function run() {
    setBusy(true);
    try {
      const r = await action();
      if (success) toast(success);
      setAsk(false);
      onDone?.(r);
      if (refresh) router.refresh();
    } catch (e) {
      toast((e as Error).message, "err");
      setAsk(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => (confirm ? setAsk(true) : void run())}>
        {busy && <Loader2 size={14} className="animate-spin" />}
        {children}
      </button>
      <Modal open={ask} onClose={() => setAsk(false)} title="Please confirm">
        <p className="text-sm text-mute mb-5">{confirm}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setAsk(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void run()}>
            {busy ? "Working…" : "Confirm"}
          </button>
        </div>
      </Modal>
    </>
  );
}

/* ───────── Cart / wishlist / compare ───────── */
const emit = (name: string, detail: unknown) => window.dispatchEvent(new CustomEvent(name, { detail }));
const cartCount = (items: { quantity: number }[]) => items.reduce((s, i) => s + i.quantity, 0);

export function AddToCart({
  productId,
  disabled,
  qty = 1,
  className = "btn btn-primary w-full",
  label = "Add to Cart",
  buyNow,
}: {
  productId: string;
  disabled?: boolean;
  qty?: number;
  className?: string;
  label?: string;
  buyNow?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function add() {
    setBusy(true);
    try {
      const c = await api<{ items: { quantity: number }[] }>("cart/items", { body: { productId, quantity: qty } });
      emit("cart:count", cartCount(c.items));
      if (buyNow) router.push("/checkout");
      else toast("Added to cart");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" className={className} disabled={disabled || busy} onClick={() => void add()}>
      {busy ? <Loader2 size={16} className="animate-spin" /> : buyNow ? null : <ShoppingCart size={16} />}
      {disabled ? "Out of stock" : label}
    </button>
  );
}

export function WishlistButton({
  productId,
  initial = false,
  className = "",
}: {
  productId: string;
  initial?: boolean;
  className?: string;
}) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ wished: boolean }>("wishlist", { body: { productId } });
      setOn(r.wished);
      emit("wishlist:count", r.wished ? 1 : -1);
      toast(r.wished ? "Saved to wishlist" : "Removed from wishlist", "info");
      router.refresh();
    } catch (err) {
      const m = (err as Error).message;
      toast(m.includes("sign in") ? "Sign in to use your wishlist" : m, "err");
      if (m.includes("sign in")) router.push("/login?next=" + encodeURIComponent(location.pathname));
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      onClick={(e) => void toggle(e)}
      aria-label={on ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={on}
      disabled={busy}
      className={`grid place-items-center w-9 h-9 rounded-full bg-surface/95 backdrop-blur border border-line hover:border-bad shadow-xs transition ${className}`}
    >
      <Heart size={16} className={on ? "fill-bad text-bad" : "text-mute"} />
    </button>
  );
}

type CmpItem = { id: string; cat: string };
export const readCompare = (): CmpItem[] => {
  try {
    return JSON.parse(localStorage.getItem("sg_compare") ?? "[]") as CmpItem[];
  } catch {
    return [];
  }
};
export const writeCompare = (items: CmpItem[]) => {
  localStorage.setItem("sg_compare", JSON.stringify(items));
  emit("compare:update", null);
};

export function CompareToggle({
  productId,
  category,
  className = "",
}: {
  productId: string;
  category: string;
  className?: string;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(readCompare().some((c) => c.id === productId));
    const raf = requestAnimationFrame(sync);
    window.addEventListener("compare:update", sync);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("compare:update", sync);
    };
  }, [productId]);
  function toggle() {
    const list = readCompare();
    if (list.some((c) => c.id === productId)) {
      writeCompare(list.filter((c) => c.id !== productId));
    } else {
      if (list.length && list[0].cat !== category) {
        return toast("You can only compare products from the same category. Clear your comparison first.", "err");
      }
      if (list.length >= 4) return toast("You can compare up to 4 products", "err");
      writeCompare([...list, { id: productId, cat: category }]);
      toast("Added to comparison", "info");
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      className={`inline-flex items-center gap-1.5 text-xs font-medium transition ${on ? "text-accent" : "text-mute hover:text-ink"} ${className}`}
    >
      <GitCompareArrows size={14} />
      {on ? "Comparing" : "Compare"}
    </button>
  );
}

export function QuantityInput({
  value,
  onChange,
  max = 20,
}: {
  value: number;
  onChange: (n: number) => void;
  max?: number;
}) {
  return (
    <div className="inline-flex items-center border border-line rounded-lg overflow-hidden bg-surface" role="group" aria-label="Quantity">
      <button
        type="button"
        className="w-10 h-11 grid place-items-center hover:bg-card2 disabled:opacity-40 transition"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        aria-label="Decrease quantity"
      >
        <Minus size={14} />
      </button>
      <span className="w-10 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="w-10 h-11 grid place-items-center hover:bg-card2 disabled:opacity-40 transition"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        aria-label="Increase quantity"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

export function PurchasePanel({ productId, stock }: { productId: string; stock: number }) {
  const [qty, setQty] = useState(1);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <QuantityInput value={qty} onChange={setQty} max={Math.max(1, Math.min(20, stock))} />
      <AddToCart productId={productId} qty={qty} disabled={stock <= 0} className="btn btn-primary flex-1 min-w-36" />
      <AddToCart productId={productId} qty={qty} disabled={stock <= 0} className="btn btn-ghost flex-1 min-w-28" label="Buy Now" buyNow />
    </div>
  );
}

/* ───────── Search ───────── */
type Suggestion = { name: string; slug: string; price: number; brand: string | null; image: string | null };

export function SearchBar({ className = "", onNavigate, autoFocus = false }: { className?: string; onNavigate?: () => void; autoFocus?: boolean }) {
  const router = useRouter();
  const listId = useId();
  const [v, setV] = useState("");
  const [sugg, setSugg] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [autoFocus]);

  function change(x: string) {
    setV(x);
    setActive(-1);
    if (timer.current) clearTimeout(timer.current);
    if (x.trim().length < 2) {
      setSugg([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setOpen(true);
    const mySeq = ++seq.current;
    timer.current = setTimeout(async () => {
      try {
        const r = await api<{ items: Suggestion[] }>(`products?q=${encodeURIComponent(x.trim())}&pageSize=6`);
        if (mySeq !== seq.current) return;
        setSugg(r.items);
      } catch {
        if (mySeq === seq.current) setSugg([]);
      } finally {
        if (mySeq === seq.current) setLoading(false);
      }
    }, 220);
  }

  function go() {
    const term = v.trim();
    setOpen(false);
    onNavigate?.();
    router.push(term ? `/products?q=${encodeURIComponent(term)}` : "/products");
  }

  function pick(s: Suggestion) {
    setOpen(false);
    setSugg([]);
    setV("");
    onNavigate?.();
    router.push(`/products/${s.slug}`);
  }

  const showPanel = open && v.trim().length >= 2;

  return (
    <form
      className={`relative ${className}`}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (active >= 0 && sugg[active]) pick(sugg[active]);
        else go();
      }}
    >
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none" />
      <input
        ref={inputRef}
        className="input pl-9 pr-9"
        placeholder="Search GPUs, CPUs, SSDs…"
        value={v}
        onChange={(e) => change(e.target.value)}
        onFocus={() => v.trim().length >= 2 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 160)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            return;
          }
          if (!showPanel || !sugg.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % sugg.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i <= 0 ? sugg.length - 1 : i - 1));
          }
        }}
        aria-label="Search products"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
      />
      {loading && <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-mute animate-spin" />}

      {showPanel && (
        <div className="absolute z-50 top-full left-0 right-0 mt-2 card p-1.5 shadow-xl overflow-hidden min-w-[260px]">
          <ul id={listId} role="listbox" aria-label="Product suggestions">
            {loading && !sugg.length && (
              <li className="px-3 py-3 flex items-center gap-2 text-sm text-mute">
                <Loader2 size={14} className="animate-spin" /> Searching…
              </li>
            )}
            {!loading && !sugg.length && <li className="px-3 py-3 text-sm text-mute">No products match “{v.trim()}”.</li>}
            {sugg.map((s, i) => (
              <li key={s.slug} id={`${listId}-${i}`} role="option" aria-selected={active === i}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(s)}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left transition ${active === i ? "bg-card2" : "hover:bg-card2"}`}
                >
                  <span className="relative w-10 h-10 rounded-lg bg-card2 overflow-hidden shrink-0">
                    {s.image ? <SafeImage src={s.image} alt="" className="object-contain p-1" sizes="40px" /> : <span className="grid place-items-center w-full h-full text-mute"><Search size={14} /></span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink truncate">{s.name}</span>
                    {s.brand && <span className="block text-[11px] text-mute">{s.brand}</span>}
                  </span>
                  <span className="text-xs font-semibold text-ink tabular-nums shrink-0">Rs. {Number(s.price).toLocaleString()}</span>
                </button>
              </li>
            ))}
          </ul>
          {v.trim().length >= 2 && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={go}
              className="mt-1 w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-accent hover:bg-accent/5 border-t border-line"
            >
              <span className="truncate">View all results for “{v.trim()}”</span>
              <ChevronRight size={15} />
            </button>
          )}
        </div>
      )}
    </form>
  );
}

/* ───────── Site header (client) ───────── */
export type HeaderCategory = {
  id: string;
  name: string;
  slug: string;
  product_count: number;
  children: { id: string; name: string; slug: string; product_count: number }[];
};

type NavGroup = {
  key: string;
  label: string;
  href: string;
  items: { label: string; href: string; count?: number; hint?: string }[];
};

const COMPONENT_SLUGS = [
  "processors",
  "motherboards",
  "graphics-cards",
  "memory-ram",
  "storage",
  "power-supplies",
  "computer-cases",
  "cooling-systems",
];
const ACCESSORY_SLUGS = ["monitors", "peripherals", "networking"];

function LogoMark({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-2.5 shrink-0" aria-label="Stravix Gear home">
      <span className="grid place-items-center w-9 h-9 rounded-xl bg-accent text-white shadow-xs">
        <Cpu size={19} strokeWidth={2.2} />
      </span>
      <span className="font-display font-bold text-[19px] leading-none tracking-tight text-ink">
        Stravix<span className="text-accent"> Gear</span>
      </span>
    </Link>
  );
}

export function SiteHeader({
  signedIn,
  isStaff,
  userName,
  cartCount: initialCart,
  wishCount: initialWish,
  categories,
  announcements,
}: {
  signedIn: boolean;
  isStaff: boolean;
  userName: string;
  cartCount: number;
  wishCount: number;
  categories: HeaderCategory[];
  announcements: string[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [cartOverride, setCartOverride] = useState<number | null>(null);
  const [wishDelta, setWishDelta] = useState(0);
  // `router.refresh()` after a wishlist toggle delivers a fresh absolute `initialWish`.
  // Drop the optimistic delta when that happens so the badge isn't counted twice.
  const [prevInitialWish, setPrevInitialWish] = useState(initialWish);
  if (prevInitialWish !== initialWish) {
    setPrevInitialWish(initialWish);
    setWishDelta(0);
  }
  const cart = cartOverride ?? initialCart;
  const wish = Math.max(0, initialWish + wishDelta);
  const [cmp, setCmp] = useState(0);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [acc, setAcc] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onCart = (e: Event) => setCartOverride(Number((e as CustomEvent<number>).detail) || 0);
    const onWish = (e: Event) => {
      const d = Number((e as CustomEvent<number>).detail) || 0;
      setWishDelta((n) => n + d);
    };
    const syncCmp = () => setCmp(readCompare().length);
    const raf = requestAnimationFrame(syncCmp);
    window.addEventListener("cart:count", onCart);
    window.addEventListener("wishlist:count", onWish);
    window.addEventListener("compare:update", syncCmp);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("cart:count", onCart);
      window.removeEventListener("wishlist:count", onWish);
      window.removeEventListener("compare:update", syncCmp);
    };
  }, []);

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setDrawer(false);
    setOpenMenu(null);
    setMobileSearch(false);
  }

  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenMenu(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  const bySlug = (slug: string) => categories.find((c) => c.slug === slug);
  const complete = bySlug("complete-systems");
  const gamingItems = [
    { label: "All complete systems", href: "/products?category=complete-systems", count: complete?.product_count },
    ...(complete?.children ?? []).map((c) => ({ label: c.name, href: `/products?category=${c.slug}`, count: c.product_count })),
  ];
  const componentItems = COMPONENT_SLUGS.map((slug) => bySlug(slug))
    .filter((c): c is HeaderCategory => Boolean(c))
    .map((c) => ({ label: c.name, href: `/products?category=${c.slug}`, count: c.product_count }));
  const accessoryItems = ACCESSORY_SLUGS.map((slug) => bySlug(slug))
    .filter((c): c is HeaderCategory => Boolean(c))
    .map((c) => ({ label: c.name, href: `/products?category=${c.slug}`, count: c.product_count }));

  const groups: NavGroup[] = [
    { key: "gaming", label: "Gaming PCs", href: "/products?category=complete-systems", items: gamingItems },
    { key: "components", label: "Components", href: "/products?category=processors", items: componentItems },
    { key: "accessories", label: "Accessories", href: "/products?category=monitors", items: accessoryItems },
  ];
  const flatLinks: [string, string][] = [
    ["/", "Home"],
    ["/products", "Products"],
    ["/pc-builder", "PC Builder"],
    ["/contact", "Contact"],
  ];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const accountHref = signedIn ? (isStaff ? "/admin" : "/account") : "/login";
  const wishHref = signedIn ? "/account?tab=wishlist" : "/login?next=%2Faccount%3Ftab%3Dwishlist";
  const countBubble = (n: number) =>
    n > 0 ? (
      <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-[10px] font-bold text-white grid place-items-center tabular-nums badge-pop">
        {n > 99 ? "99+" : n}
      </span>
    ) : null;

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b border-line no-print">
      {announcements.length > 0 && (
        <div className="bg-[#0B1220] text-slate-200 text-xs">
          <div className="container-x h-9 flex items-center justify-between gap-3">
            <p className="truncate">{announcements[0]}</p>
            <Link href="/deals" className="hidden sm:inline text-blue-300 hover:text-white transition shrink-0">
              View deals
            </Link>
          </div>
        </div>
      )}

      <div className="container-x flex items-center gap-3 h-16">
        <button
          type="button"
          className="xl:hidden -ml-1 p-2 text-ink hover:bg-card2 rounded-lg transition"
          aria-label="Open menu"
          aria-expanded={drawer}
          aria-controls="mobile-menu"
          onClick={() => setDrawer(true)}
        >
          <Menu size={22} />
        </button>
        <LogoMark />

        <nav ref={navRef} className="hidden xl:flex items-center gap-1 ml-4 text-[13px] font-medium" aria-label="Main">
          {flatLinks.slice(0, 2).map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`nav-link relative px-4 py-2 rounded-full transition-all duration-300 ${
                isActive(href) 
                  ? "text-accent font-semibold bg-accent/10 shadow-sm" 
                  : "text-ink/70 hover:text-ink hover:bg-card2"
              }`}
            >
              {label}
            </Link>
          ))}

          {groups.map((g) => (
            <div
              key={g.key}
              className="relative"
              onMouseEnter={() => setOpenMenu(g.key)}
              onMouseLeave={() => setOpenMenu((cur) => (cur === g.key ? null : cur))}
            >
              <button
                type="button"
                aria-expanded={openMenu === g.key}
                aria-haspopup="true"
                onClick={() => setOpenMenu((cur) => (cur === g.key ? null : g.key))}
                className={`nav-link relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full transition-all duration-300 ${
                  openMenu === g.key 
                    ? "text-accent font-semibold bg-accent/10 shadow-sm" 
                    : "text-ink/70 hover:text-ink hover:bg-card2"
                }`}
              >
                {g.label}
                <ChevronDown 
                  size={12} 
                  className={`transition-transform duration-300 ${openMenu === g.key ? "rotate-180" : ""}`} 
                />
              </button>
              {openMenu === g.key && (
                <div className="absolute left-0 top-full pt-2 z-50">
                  <div className={`card p-2 shadow-xl dropdown-animate ${g.key === "components" ? "w-[480px] grid grid-cols-2 gap-0.5" : "w-64"}`}>
                    {g.items.map((it, idx) => (
                      <Link
                        key={it.href}
                        href={it.href}
                        onClick={() => setOpenMenu(null)}
                        style={{ animationDelay: `${idx * 30}ms` }}
                        className={`dropdown-item-animate flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 hover:bg-card2 hover:text-accent ${
                          g.key === "components" ? "text-ink" : "text-ink"
                        }`}
                      >
                        <span className="truncate">{it.label}</span>
                        {it.count != null && <span className="text-[11px] text-mute tabular-nums shrink-0">{it.count}</span>}
                      </Link>
                    ))}
                    <div className={g.key === "components" ? "col-span-2 border-t border-line mt-1 pt-1" : "border-t border-line mt-1 pt-1"}>
                      <Link
                        href={g.key === "gaming" ? "/pc-builder" : g.href}
                        onClick={() => setOpenMenu(null)}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-accent hover:bg-accent/5 transition-all duration-200"
                      >
                        {g.key === "gaming" ? "Build your own PC" : `Browse all ${g.label.toLowerCase()}`}
                        <ChevronRight size={14} />
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

          {flatLinks.slice(2).map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`nav-link relative px-4 py-2 rounded-full transition-all duration-300 ${
                isActive(href) 
                  ? "text-accent font-semibold bg-accent/10 shadow-sm" 
                  : "text-ink/70 hover:text-ink hover:bg-card2"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex-1" />

        <SearchBar className="hidden md:block w-44 lg:w-60 xl:w-48 2xl:w-64" />

        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            className="md:hidden p-2 text-mute hover:text-accent hover:bg-card2 rounded-lg transition icon-bounce"
            aria-label={mobileSearch ? "Close search" : "Open search"}
            aria-expanded={mobileSearch}
            onClick={() => setMobileSearch((s) => !s)}
          >
            {mobileSearch ? <X size={20} /> : <Search size={20} />}
          </button>
          <Link
            href="/compare"
            aria-label={`Compare products${cmp ? ` (${cmp})` : ""}`}
            className="relative hidden md:grid place-items-center p-2 text-mute hover:text-accent hover:bg-card2 rounded-lg transition-all duration-200 icon-bounce"
          >
            <GitCompareArrows size={20} />
            {countBubble(cmp)}
          </Link>
          <Link
            href={wishHref}
            aria-label={`Wishlist${wish ? ` (${wish})` : ""}`}
            className="relative grid place-items-center p-2 text-mute hover:text-accent hover:bg-card2 rounded-lg transition-all duration-200 icon-bounce"
          >
            <Heart size={20} />
            {countBubble(wish)}
          </Link>
          <Link
            href="/cart"
            aria-label={`Shopping cart${cart ? ` (${cart} items)` : ""}`}
            className="relative grid place-items-center p-2 text-mute hover:text-accent hover:bg-card2 rounded-lg transition-all duration-200 icon-bounce"
          >
            <ShoppingCart size={20} />
            {countBubble(cart)}
          </Link>
          <Link
            href={accountHref}
            aria-label={signedIn ? `Account (${userName})` : "Sign in"}
            className="hidden sm:flex items-center gap-1.5 p-2 text-mute hover:text-accent hover:bg-card2 rounded-lg transition-all duration-200 icon-bounce text-sm"
          >
            <User size={20} />
            {signedIn && <span className="hidden 2xl:inline max-w-24 truncate text-ink">{userName.split(" ")[0]}</span>}
          </Link>
        </div>
      </div>

      {mobileSearch && (
        <div className="md:hidden container-x pb-3">
          <SearchBar autoFocus onNavigate={() => setMobileSearch(false)} />
        </div>
      )}

      {drawer && (
        <div className="xl:hidden fixed inset-0 z-50" id="mobile-menu" role="dialog" aria-modal="true" aria-label="Site menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setDrawer(false)} />
          <div
            className="absolute right-0 top-0 h-full w-[min(92vw,390px)] bg-surface shadow-2xl flex flex-col slide-in-right"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) setDrawer(false);
            }}
          >
            <div className="flex items-center justify-between gap-3 px-4 h-16 border-b border-line shrink-0">
              <LogoMark onClick={() => setDrawer(false)} />
              <button
                type="button"
                className="p-2 text-mute hover:text-ink hover:bg-card2 rounded-lg transition"
                aria-label="Close menu"
                onClick={() => setDrawer(false)}
              >
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <SearchBar onNavigate={() => setDrawer(false)} />

              <nav aria-label="Mobile" className="grid gap-0.5">
                {flatLinks.slice(0, 2).map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={`px-3 py-3 rounded-lg text-[15px] font-medium transition ${
                      isActive(href) ? "text-accent bg-accent/5" : "text-ink hover:bg-card2"
                    }`}
                  >
                    {label}
                  </Link>
                ))}

                {groups.map((g) => {
                  const open = acc === g.key;
                  return (
                    <div key={g.key}>
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setAcc(open ? null : g.key)}
                        className="w-full flex items-center justify-between px-3 py-3 rounded-lg text-[15px] font-medium text-ink hover:bg-card2 transition"
                      >
                        {g.label}
                        <ChevronDown size={16} className={`text-mute transition-transform ${open ? "rotate-180" : ""}`} />
                      </button>
                      {open && (
                        <div className="ml-3 pl-3 border-l border-line grid gap-0.5 py-1">
                          {g.items.map((it) => (
                            <Link key={it.href} href={it.href} className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm text-ink hover:bg-card2 hover:text-accent transition">
                              <span>{it.label}</span>
                              {it.count != null && <span className="text-xs text-mute tabular-nums">{it.count}</span>}
                            </Link>
                          ))}
                          <Link href={g.key === "gaming" ? "/pc-builder" : g.href} className="px-3 py-2.5 rounded-lg text-sm font-medium text-accent hover:bg-accent/5">
                            {g.key === "gaming" ? "Build your own PC" : `Browse all ${g.label.toLowerCase()}`}
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })}

                {flatLinks.slice(2).map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={`px-3 py-3 rounded-lg text-[15px] font-medium transition ${
                      isActive(href) ? "text-accent bg-accent/5" : "text-ink hover:bg-card2"
                    }`}
                  >
                    {label}
                  </Link>
                ))}
              </nav>

              <div className="border-t border-line pt-4 grid grid-cols-2 gap-2">
                <Link href={wishHref} className="btn btn-ghost btn-sm justify-start">
                  <Heart size={15} /> Wishlist{wish > 0 ? ` (${wish})` : ""}
                </Link>
                <Link href="/compare" className="btn btn-ghost btn-sm justify-start">
                  <GitCompareArrows size={15} /> Compare{cmp > 0 ? ` (${cmp})` : ""}
                </Link>
                <Link href={accountHref} className="btn btn-ghost btn-sm justify-start">
                  <User size={15} /> {signedIn ? (isStaff ? "Admin dashboard" : "My account") : "Sign in"}
                </Link>
                <Link href="/deals" className="btn btn-ghost btn-sm justify-start">
                  Deals
                </Link>
              </div>

              {!signedIn && (
                <Link href="/register" className="btn btn-primary w-full">
                  Create an account
                </Link>
              )}
            </div>

            <div className="border-t border-line p-4 shrink-0">
              <Link href="/cart" className="btn btn-dark w-full justify-between">
                <span className="flex items-center gap-2">
                  <ShoppingCart size={16} /> View cart
                </span>
                <span className="text-xs font-semibold bg-white/15 rounded-full px-2 py-0.5 tabular-nums">{cart} item{cart === 1 ? "" : "s"}</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export function LogoutButton({ className = "btn btn-ghost btn-sm" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await api("auth/logout", { method: "POST", body: {} });
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}

export function NewsletterForm({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col sm:flex-row gap-2 w-full max-w-md"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api("newsletter", { body: { email } });
          toast("You're subscribed to Stravix Gear updates.");
          setEmail("");
        } catch (er) {
          toast((er as Error).message, "err");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="sr-only" htmlFor="newsletter-email">
        Email address
      </label>
      <input
        id="newsletter-email"
        className={`input ${tone === "dark" ? "!bg-white/10 !border-white/15 !text-white placeholder:!text-slate-400" : ""}`}
        type="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : null}
        Subscribe
      </button>
    </form>
  );
}

/* ───────── WhatsApp ───────── */
export function WhatsAppButton({ number }: { number: string }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  const ref = path;
  const topics: [string, string][] = [
    ["General enquiry", "Hi Stravix Gear, I have a general question."],
    ["Ask about this product", `Hi, I'm interested in this product on ${ref}`],
    ["PC build help", `Hi, I'd like help with a PC build (${ref}).`],
    ["Quotation enquiry", "Hi, I'd like to follow up on a quotation request."],
    ["Warranty support", "Hi, I need help with a warranty claim."],
  ];
  return (
    <div className="fixed bottom-4 right-4 z-30 no-print">
      {open && (
        <div className="card p-2 mb-3 w-64 shadow-xl fade-up">
          <p className="px-3 py-2 text-xs text-mute">How can we help? Chat opens in WhatsApp.</p>
          {topics.map(([l, m]) => (
            <a
              key={l}
              target="_blank"
              rel="noopener noreferrer"
              href={`https://wa.me/${number}?text=${encodeURIComponent(m)}`}
              className="block px-3 py-2 rounded-lg text-sm hover:bg-card2"
            >
              {l}
            </a>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close WhatsApp chat options" : "Chat on WhatsApp"}
        aria-expanded={open}
        className="ml-auto grid place-items-center w-12 h-12 rounded-full bg-[#16a34a] text-white shadow-md hover:brightness-105 transition"
      >
        {open ? <X size={20} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}

/* ───────── Optimized Product Image with Fallback ───────── */
export function SafeImage({
  src,
  alt,
  className = "object-cover",
  sizes = "(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw",
  priority = false,
  fallback,
}: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fallback?: ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) {
    return fallback ?? (
      <span
        role="img"
        aria-label={alt ? `${alt} image unavailable` : "Image unavailable"}
        className="absolute inset-0 grid place-items-center bg-gradient-to-b from-white to-[#E8ECF1] px-3 text-center text-xs text-mute"
      >
        Image unavailable
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      // Remote hosts (Wikimedia, favicons) are loaded directly: proxying them through
      // the Next image optimizer caused upstream 504s and blocked first paint.
      unoptimized={/^https?:\/\//i.test(src)}
      className={className}
      onError={() => setFailedSrc(src)}
    />
  );
}

/* ───────── Gallery ───────── */
const GALLERY_LABELS = ["Main", "Front", "Side", "Detail", "Ports", "Packaging"];

export function Gallery({
  images,
  children,
}: {
  images: { image_url: string; alt_text: string | null }[];
  children: ReactNode;
}) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [pos, setPos] = useState("50% 50%");
  const [loading, setLoading] = useState(false);
  if (!images.length) return <div>{children}</div>;
  const safeIndex = Math.min(i, images.length - 1);
  const label = GALLERY_LABELS[safeIndex] ?? `View ${safeIndex + 1}`;
  
  const handleImageChange = (index: number) => {
    setLoading(true);
    setI(index);
    setZoom(false);
    setTimeout(() => setLoading(false), 150);
  };

  return (
    <div>
      <div
        className="card overflow-hidden aspect-square relative cursor-zoom-in bg-gradient-to-b from-white to-[#E8ECF1]"
        onClick={() => setZoom(!zoom)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
        }}
        onMouseLeave={() => setZoom(false)}
      >
        <div
          className={`absolute inset-0 transition-all duration-300 ease-out ${loading ? 'opacity-50 scale-95' : 'opacity-100'}`}
          style={{ transform: zoom ? "scale(2)" : "none", transformOrigin: pos }}
        >
          <SafeImage
            key={images[safeIndex].image_url}
            src={images[safeIndex].image_url}
            alt={images[safeIndex].alt_text ?? ""}
            className="object-contain p-6 sm:p-10"
            sizes="(max-width: 1024px) 100vw, 50vw"
            priority
            fallback={children}
          />
        </div>
        <span className="absolute top-3 left-3 badge !bg-ink/80 !text-white !border-0 text-[11px] badge-animate">{label}</span>
        {zoom && <span className="absolute bottom-3 right-3 badge !bg-ink !text-white !border-0 text-[11px] badge-animate">Click to reset zoom</span>}
        {!zoom && images.length > 1 && (
          <span className="absolute bottom-3 left-3 text-[11px] text-mute bg-white/80 backdrop-blur px-2 py-1 rounded-md">
            Hover to zoom · {safeIndex + 1}/{images.length}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
          {images.map((im, k) => (
            <button
              type="button"
              key={`${im.image_url}-${k}`}
              onClick={() => handleImageChange(k)}
              aria-label={`View ${GALLERY_LABELS[k] ?? `image ${k + 1}`}`}
              aria-current={k === safeIndex}
              className={`relative w-16 h-16 shrink-0 overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#E8ECF1] border transition-all duration-200 ${
                k === safeIndex 
                  ? "border-accent ring-2 ring-accent/20 scale-105 shadow-md" 
                  : "border-line hover:border-accent/60 hover:scale-102"
              }`}
            >
              <SafeImage src={im.image_url} alt="" className="object-contain p-1.5 transition-transform duration-200" sizes="64px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PrintButton({ label = "Print / Save as PDF" }: { label?: string }) {
  return (
    <button type="button" className="btn btn-primary no-print" onClick={() => window.print()}>
      {label}
    </button>
  );
}

export function ReviewForm({ slug }: { slug: string }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card p-5 mt-4 grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api(`products/${slug}/reviews`, { body: { rating, text } });
          toast("Thanks for your review!");
          setText("");
          router.refresh();
        } catch (er) {
          toast((er as Error).message, "err");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="font-medium text-sm">
        Write a review <span className="text-mute font-normal">(verified purchasers only)</span>
      </p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={rating === n}
            onClick={() => setRating(n)}
            aria-label={`${n} stars`}
            className={`text-2xl leading-none p-0.5 transition ${n <= rating ? "text-amber-500" : "text-slate-300 hover:text-amber-400"}`}
          >
            ★
          </button>
        ))}
      </div>
      <label className="sr-only" htmlFor="review-text">
        Review
      </label>
      <textarea
        id="review-text"
        className="input"
        rows={3}
        placeholder="Share your experience"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={2000}
      />
      <button type="submit" className="btn btn-primary w-fit" disabled={busy}>
        {busy && <Loader2 size={14} className="animate-spin" />}
        Submit review
      </button>
    </form>
  );
}

/** Serializable wrapper so server components can trigger API calls. */
export function ApiButton({
  path,
  method,
  body,
  redirectTo,
  ...rest
}: {
  path: string;
  method?: string;
  body?: unknown;
  children: ReactNode;
  confirm?: string;
  className?: string;
  success?: string;
  refresh?: boolean;
  redirectTo?: string;
}) {
  const router = useRouter();
  return (
    <ActionButton
      {...rest}
      action={() => api(path, { method: method ?? "POST", body: body ?? {} })}
      onDone={() => {
        if (redirectTo) router.push(redirectTo);
      }}
    />
  );
}
