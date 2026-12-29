"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Minus,
  Plus,
  Trash2,
  Loader2,
  ShieldCheck,
  Truck,
  ShoppingCart,
  Tag,
  Store,
  Home,
  CreditCard,
  Building2,
  Banknote,
  Check,
  X,
  AlertTriangle,
  ArrowLeft,
  PackageOpen,
  GitCompareArrows,
  Clock,
  BadgeCheck,
} from "lucide-react";
import { api, toast, SafeImage } from "./client";
import { lkr, DISTRICTS } from "@/lib/utils";

/* ───────── Cart ───────── */
type CartLine = {
  id?: string;
  productId: string;
  name: string;
  slug: string;
  sku: string;
  image: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  stock: number;
  ok?: boolean;
  issue?: string;
};
type CartData = {
  items: CartLine[];
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  coupon: string | null;
  couponError?: string;
};

const emitCart = (d: CartData) =>
  window.dispatchEvent(new CustomEvent("cart:count", { detail: d.items.reduce((s, i) => s + i.quantity, 0) }));

export function CartView({ signedIn }: { signedIn: boolean }) {
  const [data, setData] = useState<CartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyLine, setBusyLine] = useState<string | null>(null);
  const [coupon, setCoupon] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const router = useRouter();

  function apply(d: CartData) {
    setData(d);
    emitCart(d);
  }

  useEffect(() => {
    let alive = true;
    api<CartData>("cart")
      .then((d) => {
        if (alive) apply(d);
      })
      .catch(() => {
        if (alive) setData(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function updateQty(productId: string, qty: number) {
    setBusyLine(productId);
    try {
      apply(await api<CartData>(`cart/items/${productId}`, { method: "PATCH", body: { quantity: qty } }));
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusyLine(null);
    }
  }

  async function removeItem(productId: string) {
    setBusyLine(productId);
    try {
      apply(await api<CartData>(`cart/items/${productId}`, { method: "DELETE" }));
      toast("Removed from cart", "info");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusyLine(null);
    }
  }

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!coupon.trim()) return;
    setCouponBusy(true);
    try {
      apply(await api<CartData>("cart/coupon", { body: { code: coupon.trim() } }));
      setCoupon("");
      toast("Coupon applied");
    } catch (er) {
      toast((er as Error).message, "err");
    } finally {
      setCouponBusy(false);
    }
  }

  async function removeCoupon() {
    setCouponBusy(true);
    try {
      apply(await api<CartData>("cart/coupon", { method: "DELETE" }));
      toast("Coupon removed", "info");
    } catch (er) {
      toast((er as Error).message, "err");
    } finally {
      setCouponBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="grid lg:grid-cols-[1fr_380px] gap-6" aria-busy="true" aria-label="Loading cart">
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card p-4 flex gap-4 items-center">
              <div className="skeleton w-24 h-24 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-3 w-1/3" />
                <div className="skeleton h-5 w-24" />
              </div>
            </div>
          ))}
        </div>
        <div className="card p-5 space-y-3 h-fit">
          <div className="skeleton h-5 w-1/2" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-10 w-full" />
        </div>
      </div>
    );
  }

  if (!data || !data.items.length) {
    return (
      <div className="card p-10 text-center grid place-items-center gap-3">
        <span className="grid place-items-center w-14 h-14 rounded-2xl bg-card2 text-mute">
          <ShoppingCart size={26} />
        </span>
        <h2 className="text-lg font-semibold text-ink">Your cart is empty</h2>
        <p className="text-sm text-mute max-w-sm">Browse components, peripherals and complete gaming PCs to get started.</p>
        <div className="flex flex-wrap justify-center gap-2 mt-2">
          <Link href="/products" className="btn btn-primary">Start shopping</Link>
          <Link href="/pc-builder" className="btn btn-ghost">Build a PC</Link>
        </div>
        {!signedIn && <p className="text-xs text-mute mt-2">Sign in to save your cart across devices.</p>}
      </div>
    );
  }

  const count = data.items.reduce((s, i) => s + i.quantity, 0);
  const hasIssue = data.items.some((i) => i.ok === false);
  const remainingForFree = Math.max(0, 50000 - (data.subtotal - data.discount));

  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-6">
      <section className="space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg sm:text-xl font-bold text-ink">
            Cart items <span className="text-mute font-medium text-sm">({count})</span>
          </h2>
          <Link href="/products" className="text-sm font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1">
            <ArrowLeft size={14} /> Continue shopping
          </Link>
        </div>

        {hasIssue && (
          <div className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-ink">
            <AlertTriangle size={16} className="text-warn mt-0.5 shrink-0" />
            <p>Some items have stock or availability issues. Update the quantities or remove them before checkout.</p>
          </div>
        )}

        <div className="space-y-3">
          {data.items.map((item) => {
            const busy = busyLine === item.productId;
            return (
              <article key={item.productId} className={`card p-3 sm:p-4 transition-opacity ${busy ? "opacity-60" : ""}`}>
                <div className="flex gap-3 sm:gap-4">
                  <Link
                    href={`/products/${item.slug}`}
                    className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-card2 shrink-0"
                    aria-label={item.name}
                  >
                    {item.image ? (
                      <SafeImage src={item.image} alt={item.name} className="object-contain p-1.5" sizes="96px" />
                    ) : (
                      <span className="grid place-items-center w-full h-full text-mute"><PackageOpen size={22} /></span>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/products/${item.slug}`} className="font-semibold text-sm text-ink line-clamp-2 hover:text-accent transition-colors">
                          {item.name}
                        </Link>
                        <p className="text-xs text-mute mt-0.5">SKU: {item.sku}</p>
                        <p className="text-sm text-ink font-medium mt-1.5 tabular-nums">{lkr(item.unitPrice)} <span className="text-xs text-mute font-normal">each</span></p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item.productId)}
                        disabled={busy}
                        className="p-2 -mt-1 -mr-1 text-mute hover:text-bad hover:bg-bad/10 rounded-lg transition shrink-0"
                        aria-label={`Remove ${item.name} from cart`}
                      >
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-2">
                      <div className="inline-flex items-center border border-line rounded-lg overflow-hidden bg-surface" role="group" aria-label={`Quantity for ${item.name}`}>
                        <button
                          type="button"
                          onClick={() => item.quantity > 1 && void updateQty(item.productId, item.quantity - 1)}
                          disabled={busy || item.quantity <= 1}
                          className="w-8 h-8 grid place-items-center text-ink hover:bg-card2 disabled:opacity-40 transition"
                          aria-label="Decrease quantity"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => void updateQty(item.productId, item.quantity + 1)}
                          disabled={busy || item.stock <= 0 || item.quantity >= Math.min(20, item.stock)}
                          className="w-8 h-8 grid place-items-center text-ink hover:bg-card2 disabled:opacity-40 transition"
                          aria-label="Increase quantity"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-ink tabular-nums">{lkr(item.lineTotal)}</p>
                        {item.ok === false ? (
                          <p className="text-[11px] text-bad">{item.issue ?? "Unavailable"}</p>
                        ) : item.stock > 0 && item.stock <= 3 ? (
                          <p className="text-[11px] text-warn">Only {item.stock} left</p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <aside className="lg:sticky lg:top-24 space-y-4 h-fit">
        <div className="card p-5">
          <h3 className="font-semibold text-ink mb-4">Order summary</h3>

          <form onSubmit={applyCoupon} className="mb-4">
            <label htmlFor="coupon" className="label">Coupon code</label>
            {data.coupon ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2.5">
                <span className="flex items-center gap-2 text-sm font-medium text-ok min-w-0">
                  <Tag size={15} /> <span className="truncate">{data.coupon}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void removeCoupon()}
                  disabled={couponBusy}
                  className="grid place-items-center w-7 h-7 rounded-md text-ok hover:bg-ok/15 transition"
                  aria-label="Remove coupon"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  id="coupon"
                  className="input min-w-0"
                  placeholder="Enter code"
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                  maxLength={40}
                />
                <button type="submit" className="btn btn-ghost shrink-0" disabled={couponBusy || !coupon.trim()}>
                  {couponBusy ? <Loader2 size={14} className="animate-spin" /> : "Apply"}
                </button>
              </div>
            )}
          </form>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-mute">Subtotal</span>
              <span className="text-ink tabular-nums">{lkr(data.subtotal)}</span>
            </div>
            {data.discount > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-mute">Discount{data.coupon ? ` (${data.coupon})` : ""}</span>
                <span className="text-ok tabular-nums">−{lkr(data.discount)}</span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-mute">Delivery (home)</span>
              <span className={`tabular-nums ${data.delivery === 0 ? "text-ok" : "text-ink"}`}>{data.delivery === 0 ? "Free" : lkr(data.delivery)}</span>
            </div>
            <div className="flex justify-between gap-3 border-t border-line pt-3 text-base font-bold">
              <span className="text-ink">Total</span>
              <span className="text-ink tabular-nums">{lkr(data.total)}</span>
            </div>
          </div>

          <p className="text-xs text-mute mt-3 leading-relaxed">
            {data.delivery === 0
              ? "Your order qualifies for free home delivery. Store pickup is always free."
              : `Add ${lkr(remainingForFree)} more for free home delivery (store pickup is free).`}
          </p>

          <button
            type="button"
            className="btn btn-primary w-full mt-4"
            disabled={hasIssue}
            onClick={() => router.push("/checkout")}
          >
            Proceed to checkout
          </button>
          {!signedIn && (
            <p className="text-xs text-mute mt-3 text-center">
              <Link href="/login?next=/checkout" className="text-accent font-medium hover:underline">Sign in</Link> to place your order.
            </p>
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-semibold text-ink mb-3 text-sm">Secure checkout</h3>
          <ul className="space-y-2.5 text-sm text-mute">
            <li className="flex items-center gap-2"><ShieldCheck size={15} className="text-ok shrink-0" /> Encrypted checkout</li>
            <li className="flex items-center gap-2"><BadgeCheck size={15} className="text-accent shrink-0" /> Genuine products with warranty</li>
            <li className="flex items-center gap-2"><Truck size={15} className="text-accent shrink-0" /> Islandwide delivery or store pickup</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

/* ───────── Checkout ───────── */
type Address = {
  id: string;
  recipientName: string;
  addressLine1: string;
  city: string;
  district: string;
  postalCode: string;
  phone: string;
};
type StoreOut = { id: string; name: string; address: string };
type CheckoutItem = {
  productId: string;
  productNameSnapshot: string;
  skuSnapshot: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  image?: string | null;
  slug?: string;
};
type CheckoutCart = {
  items: CheckoutItem[];
  subtotal: number;
  discount?: number;
  coupon?: string | null;
  totalAmount: number;
};
type PaymentResult =
  | { mode: "sandbox"; redirect: string }
  | { mode: "payhere"; action: string; fields: Record<string, string> }
  | null;
type Placed = { orderNumber: string; total: number; method: string; payment: PaymentResult };

const DELIVERY_OPTIONS = [
  { key: "home_delivery", title: "Home delivery", desc: "1–4 working days islandwide", icon: Home },
  { key: "store_pickup", title: "Store pickup", desc: "Collect from our showroom", icon: Store },
  { key: "click_collect", title: "Click & Collect", desc: "Order online, pick up in store", icon: Clock },
] as const;
type DeliveryMethod = (typeof DELIVERY_OPTIONS)[number]["key"];
type PaymentMethod = "card" | "bank_transfer" | "cod";

export function CheckoutForm({
  user,
  addresses,
  stores,
  cart,
}: {
  user: { name: string; email: string; phone: string };
  addresses: Address[];
  stores: StoreOut[];
  cart: CheckoutCart;
}) {
  const router = useRouter();
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("home_delivery");
  const [addressMode, setAddressMode] = useState<"saved" | "new">(addresses.length ? "saved" : "new");
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "");
  const [storeId, setStoreId] = useState(stores[0]?.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [saveAddress, setSaveAddress] = useState(false);
  const [contact, setContact] = useState({ name: user.name, email: user.email, phone: user.phone });
  const [newAddr, setNewAddr] = useState({ address: "", city: "", district: "Colombo", postalCode: "", phone: "" });
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [placed, setPlaced] = useState<Placed | null>(null);
  const idemKey = useRef<string>("");

  useEffect(() => {
    if (!idemKey.current) {
      idemKey.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `chk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    }
  }, []);

  const selectedSaved = addresses.find((a) => a.id === addressId);
  const pickup = deliveryMethod !== "home_delivery";
  const feeBase = cart.subtotal - (cart.discount ?? 0);
  const deliveryFee = deliveryMethod === "home_delivery" && feeBase > 0 && feeBase < 50000 ? 450 : 0;
  const total = feeBase + deliveryFee;
  const itemCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  const payOptions: { key: PaymentMethod; title: string; desc: string; icon: typeof CreditCard; disabled?: boolean }[] = [
    { key: "card", title: "Card payment", desc: "Visa / Mastercard via secure PayHere gateway", icon: CreditCard },
    { key: "bank_transfer", title: "Bank transfer", desc: "Pay via bank transfer using your order number as reference", icon: Building2 },
    { key: "cod", title: "Cash on delivery", desc: "Pay in cash when your order arrives (home delivery only)", icon: Banknote, disabled: pickup },
  ];

  function resolveAddress() {
    if (pickup) return { address: "", city: "", district: "", postalCode: "" };
    if (addressMode === "saved") {
      if (!selectedSaved) return null;
      return {
        address: selectedSaved.addressLine1,
        city: selectedSaved.city,
        district: selectedSaved.district,
        postalCode: selectedSaved.postalCode,
      };
    }
    return {
      address: newAddr.address.trim(),
      city: newAddr.city.trim(),
      district: newAddr.district,
      postalCode: newAddr.postalCode.trim(),
    };
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (contact.name.trim().length < 2) return setErr("Please enter your full name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email.trim())) return setErr("Please enter a valid email address.");
    if (contact.phone.trim().length < 7) return setErr("Please enter a valid phone number.");
    const addr = resolveAddress();
    if (!addr) return setErr("Please select a delivery address.");
    if (!pickup) {
      if (!addr.address || !addr.city || !addr.district) return setErr("Please complete the delivery address, city and district.");
      if (addressMode === "new" && (addr.address.length < 4 || addr.city.length < 2)) return setErr("Please enter a complete street address and city.");
      if (!newAddr.phone.trim() && !selectedSaved?.phone && !contact.phone.trim()) return setErr("Please enter a contact phone number.");
    } else if (!storeId) {
      return setErr("Please choose a pickup showroom.");
    }
    if (paymentMethod === "cod" && pickup) return setErr("Cash on delivery is only available for home delivery.");

    setBusy(true);
    try {
      const res = await api<{ orderNumber: string; total: number; payment: PaymentResult }>("orders", {
        headers: { "Idempotency-Key": idemKey.current },
        body: {
          name: contact.name.trim(),
          email: contact.email.trim(),
          phone: (addressMode === "new" && !pickup ? newAddr.phone.trim() : contact.phone.trim()) || contact.phone.trim(),
          deliveryMethod,
          pickupStoreId: pickup ? storeId : null,
          address: addr.address || undefined,
          city: addr.city || undefined,
          district: addr.district || undefined,
          postalCode: addr.postalCode || undefined,
          instructions: instructions.trim() || undefined,
          paymentMethod,
          saveAddress: !pickup && addressMode === "new" && saveAddress ? true : undefined,
          idempotencyKey: idemKey.current,
        },
      });

      window.dispatchEvent(new CustomEvent("cart:count", { detail: 0 }));

      if (res.payment?.mode === "payhere") {
        const form = document.createElement("form");
        form.method = "POST";
        form.action = res.payment.action;
        form.style.display = "none";
        for (const [k, v] of Object.entries(res.payment.fields)) {
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = k;
          input.value = v;
          form.appendChild(input);
        }
        document.body.appendChild(form);
        form.submit();
        return;
      }

      if (res.payment?.mode === "sandbox") {
        router.push(res.payment.redirect);
        return;
      }

      // Keep the confirmation panel on screen: refreshing the route here would re-run the
      // checkout server component, which now sees an empty cart and redirects to /cart.
      setPlaced({ orderNumber: res.orderNumber, total: res.total, method: paymentMethod, payment: null });
    } catch (er) {
      setErr((er as Error).message);
      toast((er as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  if (placed) {
    const bank = placed.method === "bank_transfer";
    const cod = placed.method === "cod";
    return (
      <div className="grid lg:grid-cols-[1fr_360px] gap-6">
        <div className="card p-6 sm:p-8">
          <span className="grid place-items-center w-14 h-14 rounded-2xl bg-ok/10 text-ok mb-5">
            <Check size={28} />
          </span>
          <h2 className="text-2xl font-bold text-ink">Order placed successfully</h2>
          <p className="text-sm text-mute mt-2 leading-relaxed">
            Thank you, {contact.name.split(" ")[0]}. Your order has been received and is pending confirmation. Keep your order number handy to track its progress.
          </p>

          <dl className="grid sm:grid-cols-3 gap-3 mt-6">
            <div className="rounded-xl border border-line bg-bg p-4">
              <dt className="text-xs text-mute">Order number</dt>
              <dd className="font-semibold text-ink mt-1 break-all">{placed.orderNumber}</dd>
            </div>
            <div className="rounded-xl border border-line bg-bg p-4">
              <dt className="text-xs text-mute">Total</dt>
              <dd className="font-semibold text-ink mt-1 tabular-nums">{lkr(placed.total)}</dd>
            </div>
            <div className="rounded-xl border border-line bg-bg p-4">
              <dt className="text-xs text-mute">Payment</dt>
              <dd className="font-semibold text-ink mt-1">{bank ? "Bank transfer" : cod ? "Cash on delivery" : "Card"}</dd>
            </div>
          </dl>

          {bank && (
            <div className="mt-5 rounded-xl border border-accent/25 bg-accent/5 p-4 text-sm text-ink leading-relaxed">
              <p className="font-semibold mb-1">Next step: complete your bank transfer</p>
              <p className="text-mute">
                Use <span className="font-medium text-ink">{placed.orderNumber}</span> as the transfer reference. Our team will email you the bank account details and confirm your order once the transfer is verified. Orders are reserved for 24 hours.
              </p>
            </div>
          )}
          {cod && (
            <div className="mt-5 rounded-xl border border-accent/25 bg-accent/5 p-4 text-sm text-ink leading-relaxed">
              <p className="font-semibold mb-1">Pay on delivery</p>
              <p className="text-mute">Please have <span className="font-medium text-ink">{lkr(placed.total)}</span> ready in cash when your order is delivered. Our team will call to confirm the delivery window.</p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 mt-7">
            <Link href={`/order-tracking?order=${encodeURIComponent(placed.orderNumber)}&placed=1`} className="btn btn-primary">
              Track your order
            </Link>
            <Link href="/products" className="btn btn-ghost">Continue shopping</Link>
          </div>
        </div>
        <aside className="card p-5 h-fit space-y-3 text-sm">
          <h3 className="font-semibold text-ink">What happens next</h3>
          <ol className="space-y-3 text-mute">
            <li className="flex gap-2.5"><span className="grid place-items-center w-5 h-5 rounded-full bg-accent/10 text-accent text-[11px] font-bold shrink-0">1</span> We confirm your order and payment status.</li>
            <li className="flex gap-2.5"><span className="grid place-items-center w-5 h-5 rounded-full bg-accent/10 text-accent text-[11px] font-bold shrink-0">2</span> Your items are reserved from our live showroom and warehouse stock.</li>
            <li className="flex gap-2.5"><span className="grid place-items-center w-5 h-5 rounded-full bg-accent/10 text-accent text-[11px] font-bold shrink-0">3</span> {pickup ? "We notify you when the order is ready for pickup." : "We dispatch your order and share tracking updates."}</li>
          </ol>
        </aside>
      </div>
    );
  }

  return (
    <form onSubmit={placeOrder} className="grid lg:grid-cols-[1fr_380px] gap-6" noValidate>
      <div className="space-y-5 min-w-0">
        {/* 1. Contact */}
        <section className="card p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="grid place-items-center w-6 h-6 rounded-full bg-accent text-white text-xs font-bold">1</span>
            <h2 className="text-lg font-bold text-ink">Contact information</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="co-name">Full name</label>
              <input id="co-name" className="input" required autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="co-phone">Phone number</label>
              <input id="co-phone" className="input" required type="tel" autoComplete="tel" placeholder="07X XXX XXXX" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="co-email">Email address</label>
              <input id="co-email" className="input" required type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
              <p className="text-xs text-mute mt-1.5">Order confirmation and delivery updates are sent to this email.</p>
            </div>
          </div>
        </section>

        {/* 2. Delivery */}
        <section className="card p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="grid place-items-center w-6 h-6 rounded-full bg-accent text-white text-xs font-bold">2</span>
            <h2 className="text-lg font-bold text-ink">Delivery method</h2>
          </div>
          <div role="radiogroup" aria-label="Delivery method" className="grid sm:grid-cols-3 gap-3">
            {DELIVERY_OPTIONS.map((opt) => {
              const active = deliveryMethod === opt.key;
              return (
                <label
                  key={opt.key}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition ${
                    active ? "border-accent bg-accent/5 ring-1 ring-accent" : "border-line hover:border-accent/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="deliveryMethod"
                    value={opt.key}
                    checked={active}
                    onChange={() => {
                      setDeliveryMethod(opt.key);
                      // Cash on delivery is only valid for home delivery.
                      if (opt.key !== "home_delivery" && paymentMethod === "cod") setPaymentMethod("card");
                    }}
                    className="sr-only"
                  />
                  <opt.icon size={18} className={active ? "text-accent mt-0.5 shrink-0" : "text-mute mt-0.5 shrink-0"} />
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold ${active ? "text-accent" : "text-ink"}`}>{opt.title}</span>
                    <span className="block text-xs text-mute mt-0.5">{opt.desc}</span>
                  </span>
                </label>
              );
            })}
          </div>

          {pickup ? (
            <div className="mt-5 grid gap-3">
              <div>
                <label className="label" htmlFor="co-store">Pickup showroom</label>
                {stores.length ? (
                  <select id="co-store" className="input" required value={storeId} onChange={(e) => setStoreId(e.target.value)}>
                    <option value="">Select a showroom</option>
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} — {s.address}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-bad">No showroom pickup locations are currently available. Please choose home delivery.</p>
                )}
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-card2 border border-line px-3.5 py-3 text-xs text-mute">
                <Store size={15} className="text-accent mt-0.5 shrink-0" />
                <p>Pickup is free. We will email you when your order is ready to collect. Bring your order number and NIC for collection.</p>
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-4">
              {addresses.length > 0 && (
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Address selection">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addressMode === "saved"}
                    onClick={() => setAddressMode("saved")}
                    className={`btn btn-sm ${addressMode === "saved" ? "btn-primary" : "btn-ghost"}`}
                  >
                    Saved addresses
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addressMode === "new"}
                    onClick={() => setAddressMode("new")}
                    className={`btn btn-sm ${addressMode === "new" ? "btn-primary" : "btn-ghost"}`}
                  >
                    New address
                  </button>
                </div>
              )}

              {addressMode === "saved" && addresses.length > 0 ? (
                <div className="grid gap-2.5" role="radiogroup" aria-label="Saved delivery addresses">
                  {addresses.map((a) => {
                    const active = addressId === a.id;
                    return (
                      <label
                        key={a.id}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition ${
                          active ? "border-accent bg-accent/5 ring-1 ring-accent" : "border-line hover:border-accent/40"
                        }`}
                      >
                        <input type="radio" name="savedAddress" checked={active} onChange={() => setAddressId(a.id)} className="mt-1 accent-[var(--accent)]" />
                        <span className="text-sm min-w-0">
                          <span className="block font-semibold text-ink">{a.recipientName} <span className="font-normal text-mute">· {a.phone}</span></span>
                          <span className="block text-mute mt-0.5 break-words">{a.addressLine1}, {a.city}, {a.district}{a.postalCode ? ` ${a.postalCode}` : ""}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="co-address">Street address</label>
                    <input id="co-address" className="input" required autoComplete="address-line1" placeholder="House / unit no., street, area" value={newAddr.address} onChange={(e) => setNewAddr({ ...newAddr, address: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="co-city">City</label>
                    <input id="co-city" className="input" required autoComplete="address-level2" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="co-district">District</label>
                    <select id="co-district" className="input" value={newAddr.district} onChange={(e) => setNewAddr({ ...newAddr, district: e.target.value })}>
                      {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="co-postal">Postal code <span className="text-mute font-normal">(optional)</span></label>
                    <input id="co-postal" className="input" autoComplete="postal-code" inputMode="numeric" maxLength={10} value={newAddr.postalCode} onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="co-del-phone">Delivery phone <span className="text-mute font-normal">(optional)</span></label>
                    <input id="co-del-phone" className="input" type="tel" autoComplete="tel" placeholder="Same as contact number" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} />
                  </div>
                  <label className="sm:col-span-2 flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                    <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
                    Save this address to my account for future orders
                  </label>
                </div>
              )}

              <div>
                <label className="label" htmlFor="co-notes">Delivery instructions <span className="text-mute font-normal">(optional)</span></label>
                <textarea id="co-notes" className="input" rows={2} maxLength={500} placeholder="Landmark, preferred delivery time, etc." value={instructions} onChange={(e) => setInstructions(e.target.value)} />
              </div>
            </div>
          )}
        </section>

        {/* 3. Payment */}
        <section className="card p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="grid place-items-center w-6 h-6 rounded-full bg-accent text-white text-xs font-bold">3</span>
            <h2 className="text-lg font-bold text-ink">Payment method</h2>
          </div>
          <div className="grid gap-2.5" role="radiogroup" aria-label="Payment method">
            {payOptions.map((opt) => {
              const active = paymentMethod === opt.key;
              const disabled = !!opt.disabled;
              return (
                <label
                  key={opt.key}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 transition ${
                    disabled
                      ? "border-line bg-card2 opacity-60 cursor-not-allowed"
                      : active
                        ? "border-accent bg-accent/5 ring-1 ring-accent cursor-pointer"
                        : "border-line hover:border-accent/40 cursor-pointer"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={opt.key}
                    checked={active}
                    disabled={disabled}
                    onChange={() => setPaymentMethod(opt.key)}
                    className="sr-only"
                  />
                  <opt.icon size={18} className={active ? "text-accent mt-0.5 shrink-0" : "text-mute mt-0.5 shrink-0"} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-semibold ${active ? "text-accent" : "text-ink"}`}>{opt.title}</span>
                    <span className="block text-xs text-mute mt-0.5">
                      {disabled ? "Unavailable for pickup orders — choose home delivery to pay cash on delivery." : opt.desc}
                    </span>
                  </span>
                  {active && <Check size={16} className="text-accent mt-0.5 shrink-0" />}
                </label>
              );
            })}
          </div>
          {paymentMethod === "card" && (
            <p className="flex items-start gap-2 text-xs text-mute mt-3">
              <ShieldCheck size={14} className="text-ok mt-0.5 shrink-0" />
              You will be redirected to the secure payment gateway to complete your card payment. Card details are never stored on our servers.
            </p>
          )}
        </section>

        {err && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-ink">
            <AlertTriangle size={16} className="text-bad mt-0.5 shrink-0" />
            <span>{err}</span>
          </div>
        )}
      </div>

      <aside className="lg:sticky lg:top-24 h-fit space-y-4">
        <div className="card p-5">
          <h3 className="font-semibold text-ink mb-4">Order summary</h3>
          <ul className="divide-y divide-line max-h-72 overflow-y-auto -mx-1 px-1 mb-4">
            {cart.items.map((it) => (
              <li key={it.productId} className="flex gap-3 py-2.5 first:pt-0">
                <span className="relative w-12 h-12 rounded-lg bg-card2 overflow-hidden shrink-0">
                  {it.image ? <SafeImage src={it.image} alt="" className="object-contain p-1" sizes="48px" /> : <span className="grid place-items-center w-full h-full text-mute"><PackageOpen size={16} /></span>}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-ink line-clamp-2 leading-snug">{it.productNameSnapshot}</span>
                  <span className="block text-xs text-mute mt-0.5">Qty {it.quantity} · {lkr(it.unitPrice)}</span>
                </span>
                <span className="text-sm font-medium text-ink tabular-nums shrink-0">{lkr(it.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2.5 text-sm border-t border-line pt-4">
            <div className="flex justify-between gap-3">
              <span className="text-mute">Subtotal ({itemCount} item{itemCount === 1 ? "" : "s"})</span>
              <span className="text-ink tabular-nums">{lkr(cart.subtotal)}</span>
            </div>
            {(cart.discount ?? 0) > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-mute">Coupon discount{cart.coupon ? ` (${cart.coupon})` : ""}</span>
                <span className="text-ok tabular-nums">−{lkr(cart.discount ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-mute">Delivery</span>
              <span className={`tabular-nums ${deliveryFee === 0 ? "text-ok" : "text-ink"}`}>{deliveryFee === 0 ? "Free" : lkr(deliveryFee)}</span>
            </div>
            <div className="flex justify-between gap-3 border-t border-line pt-3 text-base font-bold">
              <span className="text-ink">Total</span>
              <span className="text-ink tabular-nums">{lkr(total)}</span>
            </div>
          </div>

          <button type="submit" className="btn btn-primary w-full mt-5" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            {busy ? "Placing order…" : paymentMethod === "card" ? "Continue to payment" : "Place order"}
          </button>
          <p className="text-[11px] text-mute mt-3 text-center leading-relaxed">
            By placing your order you agree to our{" "}
            <Link href="/policies/terms" className="text-accent hover:underline">Terms &amp; Conditions</Link> and{" "}
            <Link href="/policies/return" className="text-accent hover:underline">Return Policy</Link>.
          </p>
        </div>
        <div className="card p-4 flex gap-3 text-xs text-mute">
          <Truck size={16} className="text-accent shrink-0 mt-0.5" />
          <p>Free home delivery on orders over Rs. 50,000. Flat Rs. 450 otherwise. Store pickup is always free.</p>
        </div>
      </aside>
    </form>
  );
}

/* ───────── Compare ───────── */
type CompareItem = {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  category: string | null;
  price: number;
  original_price: number | null;
  stock: number;
  rating: number;
  review_count: number;
  warranty_months: number;
  condition: string;
  image: string | null;
  sku: string;
  specs: { name: string; value: string }[];
};

export function CompareView() {
  const [ids, setIds] = useState<string[] | null>(null);
  const [result, setResult] = useState<{ key: string; items: CompareItem[]; error: string }>({
    key: "",
    items: [],
    error: "",
  });
  const key = ids ? ids.join(",") : null;

  useEffect(() => {
    const read = () => {
      let list: string[] = [];
      try {
        list = (JSON.parse(localStorage.getItem("sg_compare") ?? "[]") as { id: string }[]).map((x) => x.id);
      } catch {
        list = [];
      }
      setIds(list);
    };
    read();
    window.addEventListener("compare:update", read);
    return () => window.removeEventListener("compare:update", read);
  }, []);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    api<{ items: CompareItem[] }>(`compare?ids=${encodeURIComponent(key)}`)
      .then((r) => {
        if (alive) setResult({ key, items: r.items, error: "" });
      })
      .catch((e) => {
        if (alive) setResult({ key, items: [], error: (e as Error).message });
      });
    return () => {
      alive = false;
    };
  }, [key]);

  const loading = key === null || (key !== "" && result.key !== key);
  const items = key && result.key === key ? result.items : [];
  const error = key && result.key === key ? result.error : "";

  function remove(id: string) {
    let list: { id: string; cat: string }[] = [];
    try {
      list = JSON.parse(localStorage.getItem("sg_compare") ?? "[]") as { id: string; cat: string }[];
    } catch {
      list = [];
    }
    localStorage.setItem("sg_compare", JSON.stringify(list.filter((x) => x.id !== id)));
    window.dispatchEvent(new CustomEvent("compare:update", { detail: null }));
  }

  function clearAll() {
    localStorage.setItem("sg_compare", "[]");
    window.dispatchEvent(new CustomEvent("compare:update", { detail: null }));
  }

  if (loading) {
    return (
      <div className="card p-5" aria-busy="true">
        <div className="skeleton h-6 w-48 mb-4" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-48" />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card p-8 text-center">
        <AlertTriangle size={30} className="text-bad mx-auto mb-3" />
        <p className="font-semibold text-ink">Could not load comparison</p>
        <p className="text-sm text-mute mt-1">{error}</p>
      </div>
    );
  }

  if (!key || !items.length) {
    return (
      <div className="card p-10 text-center grid place-items-center gap-3">
        <span className="grid place-items-center w-14 h-14 rounded-2xl bg-card2 text-mute"><GitCompareArrows size={26} /></span>
        <h2 className="text-lg font-semibold text-ink">Nothing to compare yet</h2>
        <p className="text-sm text-mute max-w-md">Select “Compare” on up to 4 products from the same category to see their specifications side by side.</p>
        <Link href="/products" className="btn btn-primary mt-2">Browse products</Link>
      </div>
    );
  }

  // Build rows: fixed rows + union of all spec names
  const specNames: string[] = [];
  for (const it of items) {
    for (const s of it.specs ?? []) {
      if (!specNames.includes(s.name)) specNames.push(s.name);
    }
  }
  const specVal = (it: CompareItem, name: string) => it.specs?.find((s) => s.name === name)?.value ?? "—";

  type Row = { label: string; values: string[]; raw?: boolean };
  const fixed: Row[] = [
    { label: "Price", values: items.map((i) => lkr(i.price)) },
    { label: "Brand", values: items.map((i) => i.brand ?? "—") },
    { label: "Category", values: items.map((i) => i.category ?? "—") },
    { label: "Condition", values: items.map((i) => (i.condition ? i.condition.charAt(0).toUpperCase() + i.condition.slice(1) : "—")) },
    { label: "Warranty", values: items.map((i) => `${i.warranty_months} months`) },
    { label: "Rating", values: items.map((i) => (i.review_count ? `${i.rating} / 5 (${i.review_count})` : "No reviews")) },
    { label: "Availability", values: items.map((i) => (i.stock > 0 ? (i.stock <= 3 ? `Only ${i.stock} left` : "In stock") : "Out of stock")) },
    { label: "SKU", values: items.map((i) => i.sku) },
  ];
  const rows: Row[] = [...fixed, ...specNames.map((name) => ({ label: name, values: items.map((i) => specVal(i, name)) }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-mute">Comparing {items.length} product{items.length === 1 ? "" : "s"}. Rows with differences are highlighted.</p>
        <div className="flex gap-2">
          <Link href="/products" className="btn btn-ghost btn-sm">Add more products</Link>
          <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm text-bad">Clear all</button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full border-collapse text-sm min-w-[640px]">
          <thead>
            <tr>
              <th className="th w-36 sm:w-44 sticky left-0 z-10 !bg-card2 border-b border-line align-bottom">Specification</th>
              {items.map((it) => (
                <th key={it.id} className="p-4 border-b border-line align-top text-left font-normal min-w-[180px] bg-surface">
                  <div className="relative aspect-[4/3] rounded-xl bg-card2 overflow-hidden mb-3">
                    {it.image ? (
                      <SafeImage src={it.image} alt={it.name} className="object-contain p-3" sizes="(max-width: 640px) 50vw, 220px" />
                    ) : (
                      <span className="grid place-items-center w-full h-full text-mute"><PackageOpen size={24} /></span>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(it.id)}
                      className="absolute top-2 right-2 grid place-items-center w-7 h-7 rounded-full bg-surface/95 border border-line text-mute hover:text-bad hover:border-bad/40 transition"
                      aria-label={`Remove ${it.name} from comparison`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <Link href={`/products/${it.slug}`} className="block font-semibold text-ink leading-snug hover:text-accent line-clamp-2">{it.name}</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const distinct = new Set(row.values.map((v) => v.trim().toLowerCase())).size;
              const differs = distinct > 1;
              return (
                <tr key={row.label} className={differs ? "bg-warn/[0.06]" : ""}>
                  <th scope="row" className={`text-left font-medium text-mute p-3 sm:px-4 border-b border-line sticky left-0 z-10 text-xs sm:text-sm ${differs ? "bg-[#fdf8ee]" : "bg-surface"}`}>
                    {row.label}
                  </th>
                  {row.values.map((v, k) => (
                    <td key={k} className={`p-3 sm:px-4 border-b border-line align-top ${v === "—" ? "text-mute" : "text-ink"} ${row.label === "Price" ? "font-semibold tabular-nums" : ""}`}>
                      {v}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ───────── Sandbox Payment ───────── */
export function SandboxPay({ orderNumber, amount }: { orderNumber: string; amount: number }) {
  const [busy, setBusy] = useState<"success" | "failed" | null>(null);
  const [err, setErr] = useState("");
  const router = useRouter();

  async function pay(outcome: "success" | "failed") {
    setBusy(outcome);
    setErr("");
    try {
      await api("payments/sandbox", { body: { orderNumber, outcome } });
      if (outcome === "success") {
        toast("Payment successful");
        router.push(`/order-tracking?order=${encodeURIComponent(orderNumber)}&placed=1`);
        router.refresh();
      } else {
        toast("Payment failed. You can try again.", "err");
        setErr("The simulated payment failed. Your order is still pending — you can retry the payment.");
      }
    } catch (e) {
      setErr((e as Error).message);
      toast((e as Error).message, "err");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <span className="grid place-items-center w-11 h-11 rounded-xl bg-accent/10 text-accent"><CreditCard size={20} /></span>
          <div>
            <h1 className="text-xl font-bold text-ink">Payment gateway</h1>
            <p className="text-xs text-mute">Order {orderNumber}</p>
          </div>
        </div>

        <div className="rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-xs text-ink leading-relaxed mb-5">
          <strong>Sandbox simulator.</strong> Online payment gateway credentials are not configured, so this page simulates the gateway result through the same verification pipeline. No real money is charged.
        </div>

        <div className="rounded-xl border border-line bg-bg p-4 flex items-center justify-between gap-3 mb-5">
          <span className="text-sm text-mute">Amount payable</span>
          <span className="text-2xl font-bold text-ink tabular-nums">{lkr(amount)}</span>
        </div>

        {err && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-bad/30 bg-bad/10 px-3.5 py-3 text-sm text-ink mb-4">
            <AlertTriangle size={16} className="text-bad mt-0.5 shrink-0" />
            <span>{err}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => void pay("success")}>
            {busy === "success" ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            Simulate successful payment
          </button>
          <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => void pay("failed")}>
            {busy === "failed" ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
            Simulate failed payment
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-5 pt-4 border-t border-line text-xs text-mute">
          <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-ok" /> Signed notification verification</span>
          <Link href="/order-tracking" className="text-accent font-medium hover:underline">Track order instead</Link>
        </div>
      </div>
    </div>
  );
}
