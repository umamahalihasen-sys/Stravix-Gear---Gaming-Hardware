"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, Search, Printer } from "lucide-react";
import { api, toast, Modal, ApiButton } from "./client";
import { lkr, ORDER_STATUSES, WARRANTY_STATUSES, ROLE_NAMES, label } from "@/lib/utils";

const F = ({ l, children, span }: { l: string; children: ReactNode; span?: boolean }) => <div className={span ? "sm:col-span-2" : ""}><label className="label">{l}</label>{children}</div>;

function useAct() {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  return { busy, err, router, run: async (fn: () => Promise<unknown>, ok?: string, then?: (r: unknown) => void) => { setBusy(true); setErr(""); try { const r = await fn(); if (ok) toast(ok); then?.(r); router.refresh(); } catch (e) { setErr((e as Error).message); toast((e as Error).message, "err"); } finally { setBusy(false); } } };
}
const Err = ({ e }: { e: string }) => e ? <p role="alert" className="text-sm text-bad">{e}</p> : null;
const Btn = ({ busy, children, cls = "btn btn-primary" }: { busy: boolean; children: ReactNode; cls?: string }) => <button className={cls} disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />}{children}</button>;

/* ───────── Products ───────── */
const SPEC_TEMPLATES: Record<string, string[]> = {
  processors: ["Socket", "TDP", "Cores", "Threads", "Base Clock", "Memory Support", "Compatible Chipsets"],
  "graphics-cards": ["Length", "Power Draw", "Power Connectors", "Recommended PSU", "Memory"],
  motherboards: ["Socket", "Chipset", "Form Factor", "Memory Type", "Max Memory", "Memory Slots", "M.2 Slots", "SATA Ports"],
  "memory-ram": ["Type", "Capacity", "Speed", "Modules", "Latency"],
  storage: ["Interface", "Capacity", "Read Speed", "Write Speed"],
  "power-supplies": ["Wattage", "Efficiency", "PCIe Connectors", "Modular"],
  "computer-cases": ["Form Factor Support", "Max GPU Length", "Max Cooler Height", "Radiator Support"],
  "cooling-systems": ["Type", "Supported Sockets", "Height", "TDP Rating", "Radiator Size"],
  monitors: ["Screen Size", "Resolution", "Refresh Rate", "Panel", "Response Time"],
};
type Opt = { id: string; name: string; parent_id?: string | null; slug?: string };
export type ProductInit = { id?: string; sku: string; barcode: string; name: string; modelNumber: string; description: string; brandId: string; categoryId: string; condition: string; costPrice: number; sellingPrice: number; originalPrice: number | null; warrantyMonths: number; warrantyTerms: string; status: string; isFeatured: boolean; verificationStatus: "verified" | "needs_review"; imageStatus: "verified" | "needs_review"; verificationUrl: string; imageSourceUrl: string; images: string[]; specs: { name: string; value: string; unit: string }[] };

export function ProductForm({ init, brands, categories }: { init: ProductInit; brands: Opt[]; categories: Opt[] }) {
  const [f, setF] = useState(init); const { busy, err, run, router } = useAct();
  const set = <K extends keyof ProductInit>(k: K, v: ProductInit[K]) => setF((x) => ({ ...x, [k]: v }));
  const topSlug = (id: string) => { let c = categories.find((x) => x.id === id); while (c?.parent_id) c = categories.find((x) => x.id === c!.parent_id); return c?.slug ?? ""; };
  const payload = { ...f, barcode: f.barcode || null, modelNumber: f.modelNumber || null, brandId: f.brandId || null, categoryId: f.categoryId || null, originalPrice: f.originalPrice || null, specs: f.specs.filter((s) => s.name && s.value), images: f.images.filter(Boolean), verificationUrl: f.verificationUrl || null, imageSourceUrl: f.imageSourceUrl || null };
  const n = (v: string) => Number(v);
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); run(() => f.id ? api(`admin/products/${f.id}`, { method: "PATCH", body: payload }) : api("admin/products", { body: payload }), "Product saved", () => router.push("/admin/products")); }}>
      <section className="card p-5 grid sm:grid-cols-2 gap-4"><h2 className="sm:col-span-2 font-semibold">General</h2>
        <F l="Product name" span><input className="input" required value={f.name} onChange={(e) => set("name", e.target.value)} /></F>
        <F l="SKU"><input className="input mono" required value={f.sku} onChange={(e) => set("sku", e.target.value)} /></F>
        <F l="Barcode"><input className="input mono" value={f.barcode} onChange={(e) => set("barcode", e.target.value)} /></F>
        <F l="Model number"><input className="input" value={f.modelNumber} onChange={(e) => set("modelNumber", e.target.value)} /></F>
        <F l="Condition"><select className="input" value={f.condition} onChange={(e) => set("condition", e.target.value)}><option value="new">New</option><option value="refurbished">Refurbished</option><option value="used">Used</option></select></F>
        <F l="Brand"><select className="input" value={f.brandId} onChange={(e) => set("brandId", e.target.value)}><option value="">—</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></F>
        <F l="Category"><select className="input" value={f.categoryId} onChange={(e) => { set("categoryId", e.target.value); const t = SPEC_TEMPLATES[topSlug(e.target.value)]; if (t && !f.specs.some((s) => s.name)) set("specs", t.map((name) => ({ name, value: "", unit: "" }))); }}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.parent_id ? "   ↳ " : ""}{c.name}</option>)}</select></F>
        <F l="Description" span><textarea className="input" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} /></F>
      </section>
      <section className="card p-5 grid sm:grid-cols-3 gap-4"><h2 className="sm:col-span-3 font-semibold">Pricing & warranty</h2>
        <F l="Cost price (LKR)"><input className="input" type="number" min={0} step="0.01" required value={f.costPrice} onChange={(e) => set("costPrice", n(e.target.value))} /></F>
        <F l="Selling price (LKR)"><input className="input" type="number" min={0} step="0.01" required value={f.sellingPrice} onChange={(e) => set("sellingPrice", n(e.target.value))} /></F>
        <F l="Original price (for discount)"><input className="input" type="number" min={0} step="0.01" value={f.originalPrice ?? ""} onChange={(e) => set("originalPrice", e.target.value ? n(e.target.value) : null)} /></F>
        <F l="Warranty (months)"><input className="input" type="number" min={0} required value={f.warrantyMonths} onChange={(e) => set("warrantyMonths", n(e.target.value))} /></F>
        <F l="Warranty conditions" span><input className="input" value={f.warrantyTerms} onChange={(e) => set("warrantyTerms", e.target.value)} /></F>
        <F l="Status"><select className="input" value={f.status} onChange={(e) => set("status", e.target.value)}><option value="published">Published</option><option value="draft">Unpublished (draft)</option></select></F>
        <F l="Model verification"><select className="input" value={f.verificationStatus} onChange={(e) => set("verificationStatus", e.target.value as "verified" | "needs_review")}><option value="needs_review">Needs review</option><option value="verified">Manufacturer verified</option></select></F>
        <F l="Image verification"><select className="input" value={f.imageStatus} onChange={(e) => set("imageStatus", e.target.value as "verified" | "needs_review")}><option value="needs_review">Needs review</option><option value="verified">Exact image verified</option></select></F>
        <F l="Manufacturer / product verification URL"><input className="input" value={f.verificationUrl} onChange={(e) => set("verificationUrl", e.target.value)} placeholder="https://manufacturer.com/product/…" /></F>
        <F l="Official image source URL"><input className="input" value={f.imageSourceUrl} onChange={(e) => set("imageSourceUrl", e.target.value)} placeholder="https://manufacturer.com/product/…" /></F>
        <p className="text-xs text-mute sm:col-span-3">Only mark an image verified after confirming that it depicts this exact model on the official manufacturer or an authorized retailer page.</p>
        <label className="flex items-center gap-2 text-sm sm:col-span-2 mt-6"><input type="checkbox" className="accent-[#00d6ff]" checked={f.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} />Featured on home page</label>
      </section>
      <section className="card p-5 grid gap-3"><h2 className="font-semibold">Images</h2><p className="text-xs text-mute">Upload exact model photography (JPEG/PNG/WebP) or enter image URLs. Drag order with ↑↓ — the first image is the primary storefront image.</p>
        <input
          className="input"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/svg+xml"
          multiple
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            if (!files.length) return;
            const uploaded: string[] = [];
            for (const file of files) {
              const form = new FormData();
              form.append("file", file);
              try {
                const r = await api<{ url: string }>("admin/products/images", { form });
                uploaded.push(r.url);
              } catch (er) {
                toast((er as Error).message, "err");
              }
            }
            if (uploaded.length) {
              set("images", [...f.images.filter(Boolean), ...uploaded]);
              toast(`${uploaded.length} image${uploaded.length === 1 ? "" : "s"} uploaded`);
            }
            e.target.value = "";
          }}
        />
        {f.images.filter(Boolean).length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {f.images.filter(Boolean).map((url, i) => (
              <div key={`${url}-${i}`} className="relative rounded-xl border border-line overflow-hidden bg-gradient-to-b from-white to-[#E8ECF1]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`${f.name || "Product"} image ${i + 1}`} loading="lazy" className="w-full aspect-square object-contain p-3" />
                <div className="absolute top-2 left-2 flex gap-1">
                  {i === 0 && <span className="badge !bg-accent !text-white !border-0 text-[10px]">Primary</span>}
                  <span className="badge !bg-ink/70 !text-white !border-0 text-[10px]">#{i + 1}</span>
                </div>
                <div className="flex gap-1 p-2 border-t border-line bg-card">
                  <button type="button" className="btn btn-ghost btn-sm flex-1" disabled={i === 0} onClick={() => { const next = [...f.images.filter(Boolean)]; const [item] = next.splice(i, 1); next.splice(i - 1, 0, item); set("images", next); }} aria-label="Move earlier">↑</button>
                  <button type="button" className="btn btn-ghost btn-sm flex-1" disabled={i === f.images.filter(Boolean).length - 1} onClick={() => { const next = [...f.images.filter(Boolean)]; const [item] = next.splice(i, 1); next.splice(i + 1, 0, item); set("images", next); }} aria-label="Move later">↓</button>
                  <button type="button" className="btn btn-ghost btn-sm flex-1" disabled={i === 0} onClick={() => { const next = [...f.images.filter(Boolean)]; const [item] = next.splice(i, 1); next.unshift(item); set("images", next); }} aria-label="Set as primary">★</button>
                  <button type="button" className="btn btn-ghost btn-sm text-bad" onClick={() => set("images", f.images.filter(Boolean).filter((_, j) => j !== i))} aria-label="Remove"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
        <textarea className="input mono text-xs" rows={3} value={f.images.join("\n")} onChange={(e) => set("images", e.target.value.split("\n"))} placeholder="Paste direct image URL(s), one per line" /></section>
      <section className="card p-5 grid gap-3"><div className="flex justify-between"><h2 className="font-semibold">Technical specifications</h2><button type="button" className="btn btn-ghost btn-sm" onClick={() => set("specs", [...f.specs, { name: "", value: "", unit: "" }])}><Plus size={14} />Add</button></div>
        <p className="text-xs text-mute">Compatibility checking relies on these verified values (e.g. Socket, Form Factor, Memory Type, Length, Wattage).</p>
        {f.specs.map((s, i) => <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_80px_auto] gap-2"><input className="input" placeholder="Name" value={s.name} onChange={(e) => set("specs", f.specs.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /><input className="input" placeholder="Value" value={s.value} onChange={(e) => set("specs", f.specs.map((x, j) => j === i ? { ...x, value: e.target.value } : x))} /><input className="input" placeholder="Unit" value={s.unit} onChange={(e) => set("specs", f.specs.map((x, j) => j === i ? { ...x, unit: e.target.value } : x))} /><button type="button" className="btn btn-ghost justify-self-end" aria-label="Remove" onClick={() => set("specs", f.specs.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>)}</section>
      <Err e={err} /><div className="flex gap-2"><Btn busy={busy}>Save product</Btn><button type="button" className="btn btn-ghost" onClick={() => router.push("/admin/products")}>Cancel</button></div>
    </form>
  );
}

/* ───────── Catalog ───────── */
export function CategoryForm({ cats, edit }: { cats: Opt[]; edit?: { id: string; name: string; parentId: string; description: string; imageUrl: string; displayOrder: number } }) {
  const [open, setOpen] = useState(false); const empty = { name: "", parentId: "", description: "", imageUrl: "", displayOrder: 0 }; const [f, setF] = useState(edit ?? { id: "", ...empty }); const { busy, err, run } = useAct();
  return (<>
    <button className={edit ? "btn btn-ghost btn-sm" : "btn btn-primary"} onClick={() => setOpen(true)}>{edit ? "Edit" : <><Plus size={14} />New category</>}</button>
    <Modal open={open} onClose={() => setOpen(false)} title={edit ? "Edit category" : "New category"}>
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); const body = { name: f.name, parentId: f.parentId || null, description: f.description || null, imageUrl: f.imageUrl || null, displayOrder: Number(f.displayOrder) }; run(() => edit ? api(`admin/categories/${edit.id}`, { method: "PATCH", body }) : api("admin/categories", { body }), "Saved", () => { setOpen(false); if (!edit) setF({ id: "", ...empty }); }); }}>
        <F l="Name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></F>
        <F l="Parent (leave empty for a main category)"><select className="input" value={f.parentId} onChange={(e) => setF({ ...f, parentId: e.target.value })}><option value="">— Main category —</option>{cats.filter((c) => !c.parent_id && c.id !== edit?.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></F>
        <F l="Image URL"><input className="input" inputMode="url" placeholder="Paste direct image URL" value={f.imageUrl} onChange={(e) => setF({ ...f, imageUrl: e.target.value })} /></F>
        <F l="Display order"><input className="input" type="number" value={f.displayOrder} onChange={(e) => setF({ ...f, displayOrder: Number(e.target.value) })} /></F>
        <F l="Description"><textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></F>
        <Err e={err} /><Btn busy={busy}>Save</Btn></form>
    </Modal></>);
}
export function BrandForm({ edit }: { edit?: { id: string; name: string; logoUrl: string; description: string } }) {
  const [open, setOpen] = useState(false); const [f, setF] = useState(edit ?? { id: "", name: "", logoUrl: "", description: "" }); const { busy, err, run } = useAct();
  return (<>
    <button className={edit ? "btn btn-ghost btn-sm" : "btn btn-primary"} onClick={() => setOpen(true)}>{edit ? "Edit" : <><Plus size={14} />New brand</>}</button>
    <Modal open={open} onClose={() => setOpen(false)} title={edit ? "Edit brand" : "New brand"}>
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); const body = { name: f.name, logoUrl: f.logoUrl || null, description: f.description || null }; run(() => edit ? api(`admin/brands/${edit.id}`, { method: "PATCH", body }) : api("admin/brands", { body }), "Saved", () => setOpen(false)); }}>
        <F l="Name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></F><F l="Logo URL"><input className="input" value={f.logoUrl} onChange={(e) => setF({ ...f, logoUrl: e.target.value })} /></F><F l="Description"><textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></F><Err e={err} /><Btn busy={busy}>Save</Btn></form>
    </Modal></>);
}

/* ───────── Inventory ───────── */
function ProdSelect({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (s: string) => void }) {
  return <select className="input" required value={value} onChange={(e) => onChange(e.target.value)}><option value="">Select product…</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>;
}
function StoreSelect({ options, value, onChange }: { options: { id: string; name: string }[]; value: string; onChange: (s: string) => void }) {
  return <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>;
}
export function StockForms({ products, stores }: { products: { id: string; name: string; sku: string }[]; stores: { id: string; name: string }[] }) {
  const [a, setA] = useState({ productId: "", storeId: stores[0]?.id ?? "", type: "purchase_in", quantity: 1, note: "" });
  const [t, setT] = useState({ from: stores[1]?.id ?? "", to: stores[0]?.id ?? "", productId: "", quantity: 1 }); const x = useAct(); const y = useAct();
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <form className="card p-5 grid gap-3" onSubmit={(e) => { e.preventDefault(); x.run(() => api("admin/inventory/adjustments", { body: { ...a, quantity: Number(a.quantity), note: a.note || undefined } }), "Stock updated"); }}>
        <h3 className="font-semibold">Stock adjustment</h3>        <ProdSelect options={products.map((p) => ({ id: p.id, label: `${p.sku} — ${p.name}` }))} value={a.productId} onChange={(s) => setA({ ...a, productId: s })} /><div className="grid grid-cols-2 gap-3"><StoreSelect options={stores} value={a.storeId} onChange={(s) => setA({ ...a, storeId: s })} />
          <select className="input" value={a.type} onChange={(e) => setA({ ...a, type: e.target.value })}><option value="purchase_in">Add stock (purchase)</option><option value="adjust_add">Adjust: increase</option><option value="adjust_reduce">Reduce stock</option><option value="damaged">Record damaged</option><option value="returned">Record returned</option></select></div>
        <div className="grid grid-cols-[100px_1fr] gap-3"><input className="input" type="number" min={1} value={a.quantity} onChange={(e) => setA({ ...a, quantity: Number(e.target.value) })} aria-label="Quantity" /><input className="input" placeholder="Note / reference" value={a.note} onChange={(e) => setA({ ...a, note: e.target.value })} /></div><Err e={x.err} /><Btn busy={x.busy}>Apply</Btn></form>
      <form className="card p-5 grid gap-3" onSubmit={(e) => { e.preventDefault(); y.run(() => api("admin/inventory/transfers", { body: { from: t.from, to: t.to, items: [{ productId: t.productId, quantity: Number(t.quantity) }] } }), "Transfer completed"); }}>
        <h3 className="font-semibold">Stock transfer</h3>        <ProdSelect options={products.map((p) => ({ id: p.id, label: `${p.sku} — ${p.name}` }))} value={t.productId} onChange={(s) => setT({ ...t, productId: s })} /><div className="grid grid-cols-2 gap-3"><div><label className="label">From</label><StoreSelect options={stores} value={t.from} onChange={(s) => setT({ ...t, from: s })} /></div><div><label className="label">To</label><StoreSelect options={stores} value={t.to} onChange={(s) => setT({ ...t, to: s })} /></div></div>
        <input className="input w-28" type="number" min={1} value={t.quantity} onChange={(e) => setT({ ...t, quantity: Number(e.target.value) })} aria-label="Quantity" /><Err e={y.err} /><Btn busy={y.busy}>Transfer</Btn></form>
    </div>
  );
}
export function ThresholdInput({ productId, storeId, value, applyAll = false, labelText = "Low-stock threshold" }: { productId: string; storeId?: string; value: number; applyAll?: boolean; labelText?: string }) {
  const [v, setV] = useState(value); const { run } = useAct();
  return <input className="input !w-16 !min-h-8 !py-1 text-center mono" type="number" min={0} value={v} aria-label={labelText} onChange={(e) => setV(Number(e.target.value))} onBlur={() => v !== value && run(() => api("admin/inventory/threshold", { method: "PATCH", body: applyAll ? { productId, threshold: v } : { productId, storeId, threshold: v } }), "Threshold saved")} />;
}
export function SupplierForm() {
  const [open, setOpen] = useState(false); const [f, setF] = useState({ supplierName: "", contactPerson: "", email: "", phone: "", address: "" }); const { busy, err, run } = useAct();
  return (<><button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}><Plus size={14} />Add supplier</button>
    <Modal open={open} onClose={() => setOpen(false)} title="New supplier"><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => api("admin/suppliers", { body: f }), "Supplier added", () => setOpen(false)); }}>
      {(["supplierName", "contactPerson", "email", "phone", "address"] as const).map((k) => <F key={k} l={label(k.replace(/([A-Z])/g, "_$1"))}><input className="input" required={k === "supplierName"} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></F>)}<Err e={err} /><Btn busy={busy}>Save</Btn></form></Modal></>);
}
export function StoreEditor({ s }: { s: { id: string; name: string; address: string; phone: string; openingHours: string; status: string } }) {
  const [open, setOpen] = useState(false); const [f, setF] = useState(s); const { busy, err, run } = useAct();
  return (<><button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>Edit</button>
    <Modal open={open} onClose={() => setOpen(false)} title="Edit store"><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => api(`admin/stores/${s.id}`, { method: "PATCH", body: { name: f.name, address: f.address, phone: f.phone, openingHours: f.openingHours, status: f.status } }), "Store updated", () => setOpen(false)); }}>
      <F l="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></F><F l="Address"><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></F><F l="Phone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></F><F l="Opening hours"><input className="input" value={f.openingHours} onChange={(e) => setF({ ...f, openingHours: e.target.value })} /></F>
      <F l="Status"><select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></F><Err e={err} /><Btn busy={busy}>Save</Btn></form></Modal></>);
}

/* ───────── Orders ───────── */
export function OrderActions({ id, status, paymentStatus, method, canPay, canStatus }: { id: string; status: string; paymentStatus: string; method: string; canPay: boolean; canStatus: boolean }) {
  const [s, setS] = useState(status); const [note, setNote] = useState(""); const [courier, setCourier] = useState(""); const [tn, setTn] = useState(""); const { busy, err, run } = useAct();
  const closed = ["cancelled", "refunded"].includes(status);
  return (
    <div className="grid gap-4">
      {canPay && paymentStatus !== "paid" && !closed && <div className="card p-4 grid gap-2"><h3 className="font-semibold text-sm">Payment verification</h3><p className="text-xs text-mute">Method: {label(method)} · status {label(paymentStatus)}. Verify only after confirming the bank slip / gateway record / cash receipt.</p>
        <div className="flex gap-2"><ApiButton className="btn btn-primary btn-sm" path={`admin/orders/${id}/payment`} body={{ action: "verify" }} confirm="Mark this payment as verified and received?" success="Payment verified">Verify payment</ApiButton><ApiButton className="btn btn-danger btn-sm" path={`admin/orders/${id}/payment`} body={{ action: "reject" }} confirm="Reject this payment?">Reject</ApiButton></div></div>}
      {canStatus && !closed && <form className="card p-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => api(`admin/orders/${id}/status`, { method: "PATCH", body: { status: s, note: note || undefined, courier: courier || undefined, trackingNumber: tn || undefined } }), "Order updated"); }}>
        <h3 className="font-semibold text-sm">Update order</h3>
        <select className="input" value={s} onChange={(e) => setS(e.target.value)}>{ORDER_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select>
        <div className="grid grid-cols-2 gap-2"><input className="input" placeholder="Courier" value={courier} onChange={(e) => setCourier(e.target.value)} /><input className="input mono" placeholder="Tracking number" value={tn} onChange={(e) => setTn(e.target.value)} /></div>
        <input className="input" placeholder="Note to customer (optional)" value={note} onChange={(e) => setNote(e.target.value)} /><Err e={err} />
        <Btn busy={busy}>Save status</Btn><p className="text-[11px] text-mute">Cancelling releases reserved stock. Shipping/delivery deducts stock. Refunds mark payment refunded.</p></form>}
    </div>
  );
}

/* ───────── Quotations ───────── */
type QItem = { productId?: string | null; description: string; quantity: number; unitPrice: number };
export function QuotationEditor({ id, status, items, validUntil, notes, products }: { id: string; status: string; items: QItem[]; validUntil: string; notes: string; products: { id: string; name: string; price: number }[] }) {
  const [rows, setRows] = useState<QItem[]>(items); const [v, setV] = useState(validUntil); const [n, setN] = useState(notes); const { busy, err, run, router } = useAct();
  const total = rows.reduce((s, r) => s + r.quantity * r.unitPrice, 0); const locked = ["converted"].includes(status);
  const save = (st?: string) => run(() => api(`admin/quotations/${id}`, { method: "PATCH", body: { items: rows.filter((r) => r.description), validUntil: v || null, notes: n, status: st } }), "Quotation saved");
  return (
    <div className="grid gap-4">
      <div className="card p-5 grid gap-3"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Line items</h2>{!locked && <div className="flex flex-wrap gap-2 min-w-0"><select className="input !w-full sm:!w-64 !min-h-8" value="" onChange={(e) => { const p = products.find((x) => x.id === e.target.value); if (p) setRows([...rows, { productId: p.id, description: p.name, quantity: 1, unitPrice: p.price }]); }}><option value="">+ Add catalogue product…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows([...rows, { description: "", quantity: 1, unitPrice: 0 }])}>+ Custom line</button></div>}</div>
        {rows.map((r, i) => <div key={i} className="overflow-x-auto"><div className="grid grid-cols-[1fr_70px_120px_110px_auto] gap-2 items-center min-w-[560px]"><input className="input" value={r.description} disabled={locked} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} /><input className="input" type="number" min={1} disabled={locked} value={r.quantity} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, quantity: Number(e.target.value) } : x))} aria-label="Qty" /><input className="input mono" type="number" min={0} disabled={locked} value={r.unitPrice} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, unitPrice: Number(e.target.value) } : x))} aria-label="Negotiated unit price" /><span className="mono text-sm text-right">{lkr(r.quantity * r.unitPrice)}</span><button type="button" className="btn btn-ghost" disabled={locked} onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 size={14} /></button></div></div>)}
        <p className="text-right font-semibold">Total <span className="mono text-accent ml-2">{lkr(total)}</span></p></div>
      <div className="card p-5 grid sm:grid-cols-2 gap-3"><F l="Valid until"><input className="input" type="date" value={v} onChange={(e) => setV(e.target.value)} disabled={locked} /></F><F l="Notes / terms (shown to customer)" span><textarea className="input" rows={3} value={n} onChange={(e) => setN(e.target.value)} disabled={locked} /></F></div>
      <Err e={err} />
      {!locked && <div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={busy} onClick={() => save()}>Save quotation</button><button className="btn btn-violet" disabled={busy || !rows.length} onClick={() => save("sent")}>Save & send by email</button><button className="btn btn-ghost" disabled={busy} onClick={() => save("approved")}>Mark approved</button><button className="btn btn-danger" disabled={busy} onClick={() => save("rejected")}>Reject</button>
        {["approved", "sent", "quoted"].includes(status) && <ApiButton className="btn btn-primary" path={`admin/quotations/${id}/convert`} confirm="Convert this quotation into an order? Stock will be reserved at the negotiated prices." success="Converted to order" redirectTo="/admin/orders">Convert to order</ApiButton>}</div>}
      <button className="btn btn-ghost w-fit" onClick={() => router.push(`/admin/quotations/${id}/print`)}><Printer size={14} />PDF / print view</button>
    </div>
  );
}

/* ───────── Warranty / support ───────── */
export function ClaimEditor({ id, status, inspection, resolution }: { id: string; status: string; inspection: string; resolution: string }) {
  const [open, setOpen] = useState(false); const [s, setS] = useState(status); const [i, setI] = useState(inspection); const [r, setR] = useState(resolution); const { busy, err, run } = useAct();
  return (<><button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>Review</button>
    <Modal open={open} onClose={() => setOpen(false)} title="Update warranty claim"><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => api(`admin/warranty/${id}`, { method: "PATCH", body: { status: s, inspectionNotes: i, resolutionNotes: r } }), "Claim updated; customer notified", () => setOpen(false)); }}>
      <F l="Status"><select className="input" value={s} onChange={(e) => setS(e.target.value)}>{WARRANTY_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></F>
      <F l="Inspection notes"><textarea className="input" rows={3} value={i} onChange={(e) => setI(e.target.value)} /></F><F l="Repair / replacement details"><textarea className="input" rows={3} value={r} onChange={(e) => setR(e.target.value)} /></F><Err e={err} /><Btn busy={busy}>Save</Btn></form></Modal></>);
}
export function TicketReply({ id, status }: { id: string; status: string }) {
  const [open, setOpen] = useState(false); const [m, setM] = useState(""); const { busy, err, run } = useAct();
  return (<><button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>Reply</button>
    <Modal open={open} onClose={() => setOpen(false)} title="Reply to ticket"><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => api(`support/tickets/${id}/messages`, { body: { message: m } }), "Reply sent", () => { setOpen(false); setM(""); }); }}>
      <textarea className="input" rows={5} required value={m} onChange={(e) => setM(e.target.value)} placeholder="Type your response…" /><Err e={err} /><div className="flex gap-2"><Btn busy={busy}>Send reply</Btn>{status !== "closed" && <ApiButton className="btn btn-ghost" path={`admin/support/${id}`} method="PATCH" body={{ status: "closed" }} success="Ticket closed">Close ticket</ApiButton>}</div></form></Modal></>);
}

/* ───────── POS ───────── */
type PosItem = { id: string; name: string; sku: string; barcode: string | null; price: number; stock: number };
export function Pos({ stores, maxDiscountPct }: { stores: { id: string; name: string }[]; maxDiscountPct: number }) {
  const [store, setStore] = useState(stores[0]?.id ?? ""); const [term, setTerm] = useState(""); const [res, setRes] = useState<PosItem[]>([]); const [cart, setCart] = useState<(PosItem & { qty: number })[]>([]);
  const [disc, setDisc] = useState(0); const [pay, setPay] = useState("cash"); const [email, setEmail] = useState(""); const [rc, setRc] = useState(""); const [receipt, setReceipt] = useState(""); const ref = useRef<HTMLInputElement>(null); const { busy, err, run, router } = useAct();
  useEffect(() => { ref.current?.focus(); }, []);
  const add = (p: PosItem) => { if (p.stock <= 0) return toast("Out of stock at this location", "err"); setCart((c) => c.find((x) => x.id === p.id) ? c.map((x) => x.id === p.id ? { ...x, qty: Math.min(x.qty + 1, p.stock) } : x) : [...c, { ...p, qty: 1 }]); setRes([]); setTerm(""); ref.current?.focus(); };
  async function search(submit?: boolean) {
    if (!term.trim()) return setRes([]);
    try { const r = await api<{ items: PosItem[] }>(`admin/pos/products?q=${encodeURIComponent(term)}&store=${store}`); setRes(r.items); if (submit && r.items.length === 1 && (r.items[0].barcode === term.trim() || r.items.length === 1)) add(r.items[0]); } catch (e) { toast((e as Error).message, "err"); }
  }
  const sub = cart.reduce((s, c) => s + c.price * c.qty, 0); const total = Math.max(0, sub - disc); const cap = (sub * maxDiscountPct) / 100;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 items-start [&>*]:min-w-0">
      <div className="grid gap-3">
        <div className="card p-4 grid gap-3"><div className="grid sm:grid-cols-[1fr_240px] gap-3"><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input ref={ref} className="input pl-9 mono" placeholder="Scan barcode or search SKU / name — press Enter" value={term} onChange={(e) => { setTerm(e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(true); } }} onKeyUp={() => term.length > 2 && search()} /></div>
          <select className="input" value={store} onChange={(e) => { setStore(e.target.value); setCart([]); }} aria-label="Store">{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          {res.length > 0 && <ul className="grid gap-1">{res.map((p) => <li key={p.id}><button className="w-full text-left flex justify-between gap-3 px-3 py-2 rounded-lg hover:bg-card2 text-sm" onClick={() => add(p)}><span className="truncate">{p.name} <span className="mono text-xs text-mute">{p.sku}</span></span><span className="mono shrink-0">{lkr(p.price)} · <span className={p.stock > 0 ? "text-ok" : "text-bad"}>{p.stock} in stock</span></span></button></li>)}</ul>}</div>
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Item</th><th className="th">Price</th><th className="th">Qty</th><th className="th text-right">Total</th><th className="th" /></tr></thead><tbody>
          {cart.map((c) => <tr key={c.id}><td className="td">{c.name}<p className="mono text-[11px] text-mute">{c.sku}</p></td><td className="td mono">{lkr(c.price)}</td><td className="td"><input className="input !w-16 !min-h-8 !py-1 mono" type="number" min={1} max={c.stock} value={c.qty} onChange={(e) => setCart(cart.map((x) => x.id === c.id ? { ...x, qty: Math.max(1, Math.min(c.stock, Number(e.target.value))) } : x))} /></td><td className="td mono text-right">{lkr(c.price * c.qty)}</td><td className="td"><button aria-label="Remove" onClick={() => setCart(cart.filter((x) => x.id !== c.id))}><Trash2 size={14} className="text-mute hover:text-bad" /></button></td></tr>)}
          {!cart.length && <tr><td colSpan={5} className="td text-center text-mute py-10">Scan or search to add items</td></tr>}</tbody></table></div>
        <details className="card p-4"><summary className="cursor-pointer text-sm font-medium">Process a return</summary>
          <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); run(() => api("admin/pos/returns", { body: { receipt: rc } }), "Return recorded; stock restored", () => setRc("")); }}><input className="input mono" placeholder="Receipt number RC-…" value={rc} onChange={(e) => setRc(e.target.value)} required /><Btn busy={busy} cls="btn btn-ghost">Return sale</Btn></form></details>
      </div>
      <aside className="card p-5 grid gap-3 lg:sticky lg:top-4">
        <h2 className="font-semibold">Sale</h2>
        <dl className="grid gap-1 text-sm"><div className="flex justify-between"><dt className="text-mute">Subtotal</dt><dd className="mono">{lkr(sub)}</dd></div></dl>
        <F l={`Discount (LKR) — max ${maxDiscountPct}% = ${lkr(cap)}`}><input className="input mono" type="number" min={0} max={cap} value={disc} onChange={(e) => setDisc(Number(e.target.value))} /></F>
        <p className="flex justify-between text-xl font-semibold"><span>Total</span><span className="mono text-accent">{lkr(total)}</span></p>
        <F l="Payment method"><select className="input" value={pay} onChange={(e) => setPay(e.target.value)}><option value="cash">Cash</option><option value="card">Card (POS terminal)</option><option value="bank_transfer">Bank transfer</option><option value="qr">QR / wallet</option></select></F>
        <F l="Customer email (optional)"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></F><Err e={err} />
        <button className="btn btn-primary" disabled={busy || !cart.length} onClick={() => run(() => api("admin/pos/sales", { body: { storeId: store, items: cart.map((c) => ({ productId: c.id, quantity: c.qty })), discount: disc, paymentMethod: pay, customerEmail: email || undefined } }), "Sale completed", (r) => { setReceipt((r as { id: string }).id); setCart([]); setDisc(0); setEmail(""); })}>{busy && <Loader2 size={14} className="animate-spin" />}Complete sale</button>
        {receipt && <button className="btn btn-ghost" onClick={() => router.push(`/admin/pos/receipt/${receipt}`)}><Printer size={14} />Print receipt</button>}
      </aside>
    </div>
  );
}

/* ───────── Content, promos, staff ───────── */
export function ContentEditor({ k, title, value, rows = 5 }: { k: string; title: string; value: string; rows?: number }) {
  const [v, setV] = useState(value); const { busy, err, run } = useAct();
  return <form className="card p-4 grid gap-2" onSubmit={(e) => { e.preventDefault(); run(() => api(`admin/content/${k}`, { method: "PUT", body: { value: v } }), "Content saved"); }}><div className="flex justify-between"><label className="font-medium text-sm" htmlFor={k}>{title}</label><span className="mono text-[10px] text-mute">{k}</span></div><textarea id={k} className={`input ${k.startsWith("json_") ? "mono text-xs" : ""}`} rows={rows} value={v} onChange={(e) => setV(e.target.value)} /><Err e={err} /><Btn busy={busy} cls="btn btn-primary btn-sm w-fit">Save</Btn></form>;
}
export function CouponForm() {
  const [f, setF] = useState({ code: "", description: "", discountType: "percent", discountValue: 10, minimumOrder: 0, usageLimit: "", expiryDate: "" }); const { busy, err, run } = useAct();
  return <form className="card p-5 grid sm:grid-cols-3 gap-3" onSubmit={(e) => { e.preventDefault(); run(() => api("admin/coupons", { body: { ...f, usageLimit: f.usageLimit ? Number(f.usageLimit) : null, expiryDate: f.expiryDate || null } }), "Coupon created"); }}>
    <h3 className="font-semibold sm:col-span-3">New coupon</h3><F l="Code"><input className="input mono uppercase" required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></F><F l="Type"><select className="input" value={f.discountType} onChange={(e) => setF({ ...f, discountType: e.target.value })}><option value="percent">Percent %</option><option value="fixed">Fixed LKR</option></select></F><F l="Value"><input className="input" type="number" min={0} value={f.discountValue} onChange={(e) => setF({ ...f, discountValue: Number(e.target.value) })} /></F>
    <F l="Minimum order (LKR)"><input className="input" type="number" min={0} value={f.minimumOrder} onChange={(e) => setF({ ...f, minimumOrder: Number(e.target.value) })} /></F><F l="Usage limit"><input className="input" type="number" min={1} value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: e.target.value })} /></F><F l="Expiry date"><input className="input" type="date" value={f.expiryDate} onChange={(e) => setF({ ...f, expiryDate: e.target.value })} /></F>
    <F l="Description" span><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></F><div className="sm:col-span-3"><Err e={err} /><Btn busy={busy}>Create coupon</Btn></div></form>;
}
export function StaffForm() {
  const [f, setF] = useState({ fullName: "", email: "", phone: "", password: "", role: "cashier" }); const { busy, err, run } = useAct();
  return <form className="card p-5 grid sm:grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); run(() => api("admin/users", { body: { ...f, phone: f.phone || undefined } }), "Employee account created", () => setF({ ...f, fullName: "", email: "", password: "" })); }}>
    <h3 className="font-semibold sm:col-span-2">Add employee</h3><F l="Full name"><input className="input" required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></F><F l="Email"><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></F><F l="Temporary password"><input className="input" type="password" required minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></F>
    <F l="Role"><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLE_NAMES.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></F><div className="sm:col-span-2"><Err e={err} /><Btn busy={busy}>Create account</Btn></div></form>;
}
export function RoleEditor({ id, roles, self }: { id: string; roles: string[]; self: boolean }) {
  const [r, setR] = useState(roles[0] ?? "customer"); const { run } = useAct();
  return <select className="input !min-h-8 !py-1 !w-44 text-xs" value={r} disabled={self} aria-label="Role" onChange={(e) => { setR(e.target.value); run(() => api(`admin/users/${id}`, { method: "PATCH", body: { roles: [e.target.value] } }), "Role updated"); }}>{ROLE_NAMES.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select>;
}
