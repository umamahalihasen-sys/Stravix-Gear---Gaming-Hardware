"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Save,
  Share2,
  Copy,
  ShoppingCart,
  PackageOpen,
  RefreshCw,
  Plus,
  Minus,
  Cpu,
  Info,
} from "lucide-react";
import { api, toast, Modal, SafeImage } from "./client";
import { BuilderPreview } from "./three/builder-preview";
import type { PreviewPart } from "./three/builder-canvas";
import { COMPONENT_TYPES, runChecks, type BuildPart, type Status } from "@/lib/compat";
import { lkr } from "@/lib/utils";

export type BuilderComp = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  brand: string | null;
  price: number;
  stock: number;
  image: string | null;
  verification_status: "verified" | "needs_review";
  specs: Record<string, string>;
};
export type BuilderInitial = {
  id?: string;
  name: string;
  shareCode?: string;
  items: { type: string; quantity: number; comp: BuilderComp }[];
};

type ApiComp = Omit<BuilderComp, "brand" | "image" | "sku"> & { brand: string | null; image: string | null; sku?: string };

const SPEC_HINTS: Record<string, string[]> = {
  cpu: ["Socket", "Cores", "Threads", "TDP", "Memory Support"],
  motherboard: ["Socket", "Chipset", "Form Factor", "Memory Type", "Memory Slots"],
  ram: ["Type", "Capacity", "Modules", "Speed"],
  gpu: ["Memory", "Length", "Power Draw", "Recommended PSU"],
  storage: ["Capacity", "Interface", "Type"],
  psu: ["Wattage", "Efficiency", "PCIe Connectors"],
  case: ["Form Factor Support", "Max GPU Length", "Max Cooler Height"],
  cooler: ["Type", "Supported Sockets", "TDP Rating", "Height", "Radiator Size"],
  fans: ["Size", "Pack Size", "Airflow"],
};

const STATUS_META: Record<Status | "incomplete", { label: string; detail: string; cls: string; icon: typeof CheckCircle2 }> = {
  compatible: {
    label: "Compatible",
    detail: "All selected parts pass every compatibility check.",
    cls: "border-ok/30 bg-ok/10 text-ok",
    icon: CheckCircle2,
  },
  warning: {
    label: "Compatible with warnings",
    detail: "Some checks raised warnings. Review them before ordering.",
    cls: "border-warn/30 bg-warn/10 text-warn",
    icon: AlertTriangle,
  },
  verify: {
    label: "Manual verification needed",
    detail: "One or more selected products or specifications are not manufacturer-verified, so compatibility checks are withheld.",
    cls: "border-warn/30 bg-warn/10 text-warn",
    icon: HelpCircle,
  },
  incompatible: {
    label: "Incompatible parts",
    detail: "One or more parts cannot be used together. Replace them to continue.",
    cls: "border-bad/30 bg-bad/10 text-bad",
    icon: XCircle,
  },
  incomplete: {
    label: "Build incomplete",
    detail: "Select the remaining required components to finish your build.",
    cls: "border-line bg-card2 text-mute",
    icon: Info,
  },
};

const CHECK_STYLE: Record<Status, { icon: typeof CheckCircle2; cls: string; iconCls: string }> = {
  compatible: { icon: CheckCircle2, cls: "border-ok/25 bg-ok/[0.06]", iconCls: "text-ok" },
  warning: { icon: AlertTriangle, cls: "border-warn/30 bg-warn/[0.07]", iconCls: "text-warn" },
  incompatible: { icon: XCircle, cls: "border-bad/30 bg-bad/[0.06]", iconCls: "text-bad" },
  verify: { icon: HelpCircle, cls: "border-line bg-card2", iconCls: "text-mute" },
};

function initialSelections(initial?: BuilderInitial) {
  const nextParts: Record<string, BuilderComp> = {};
  const nextQty: Record<string, number> = {};
  for (const it of initial?.items ?? []) {
    nextParts[it.type] = it.comp;
    nextQty[it.type] = it.quantity;
  }
  return { nextParts, nextQty };
}

export function PcBuilder({ signedIn, initial }: { signedIn: boolean; initial?: BuilderInitial }) {
  const router = useRouter();
  const seed = useMemo(() => initialSelections(initial), [initial]);
  const [parts, setParts] = useState<Record<string, BuilderComp>>(seed.nextParts);
  const [qty, setQty] = useState<Record<string, number>>(seed.nextQty);
  const [buildName, setBuildName] = useState(initial?.name ?? "My custom build");
  const [savedId, setSavedId] = useState<string | undefined>(initial?.id);
  const [shareCode, setShareCode] = useState<string | undefined>(initial?.shareCode);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);

  // Picker modal state
  const [pickerType, setPickerType] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState<ApiComp[]>([]);
  const [optLoading, setOptLoading] = useState(false);
  const [optError, setOptError] = useState("");
  const seq = useRef(0);

  const loadOptions = useCallback(async (type: string, term: string) => {
    const my = ++seq.current;
    setOptLoading(true);
    setOptError("");
    try {
      const r = await api<{ items: ApiComp[] }>(
        `pc-builder/components?type=${encodeURIComponent(type)}&q=${encodeURIComponent(term.trim())}`,
      );
      if (my !== seq.current) return;
      setOptions(r.items);
    } catch (e) {
      if (my === seq.current) {
        setOptions([]);
        setOptError((e as Error).message);
      }
    } finally {
      if (my === seq.current) setOptLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!pickerType) return;
    const t = setTimeout(() => void loadOptions(pickerType, search), search ? 200 : 0);
    return () => clearTimeout(t);
  }, [pickerType, search, loadOptions]);

  function openPicker(type: string) {
    setPickerType(type);
    setSearch("");
    setOptions([]);
    setOptError("");
  }

  function choose(type: string, c: ApiComp) {
    const comp: BuilderComp = {
      id: c.id,
      name: c.name,
      slug: c.slug,
      sku: c.sku ?? "",
      brand: c.brand ?? null,
      price: Number(c.price),
      stock: Number(c.stock),
      image: c.image ?? null,
      verification_status: c.verification_status,
      specs: c.specs ?? {},
    };
    setParts((p) => ({ ...p, [type]: comp }));
    setQty((q) => ({ ...q, [type]: q[type] ?? 1 }));
    setPickerType(null);
    toast(`${comp.name} added to build`);
  }

  function removePart(type: string) {
    setParts((p) => {
      const n = { ...p };
      delete n[type];
      return n;
    });
    setQty((q) => {
      const n = { ...q };
      delete n[type];
      return n;
    });
  }

  function setQuantity(type: string, n: number) {
    const comp = parts[type];
    const max = Math.max(1, Math.min(8, comp?.stock ?? 1));
    setQty((q) => ({ ...q, [type]: Math.max(1, Math.min(max, n || 1)) }));
  }

  function resetBuild() {
    setParts({});
    setQty({});
    setSavedId(undefined);
    setShareCode(undefined);
    setBuildName("My custom build");
  }

  const selected = useMemo(
    () =>
      COMPONENT_TYPES.flatMap((def) => {
        const comp = parts[def.key];
        return comp ? [{ def, comp, quantity: qty[def.key] ?? 1 }] : [];
      }),
    [parts, qty],
  );

  const buildParts: BuildPart[] = useMemo(
    () =>
      selected.map(({ def, comp, quantity }) => ({
        type: def.key,
        name: comp.name,
        specs: comp.specs,
        verified: comp.verification_status === "verified",
        quantity,
      })),
    [selected],
  );

  const previewParts = useMemo<Record<string, PreviewPart>>(
    () => Object.fromEntries(selected.map(({ def, comp }) => [def.key, { name: comp.name, specs: comp.specs }])),
    [selected],
  );

  const result = useMemo(() => runChecks(buildParts), [buildParts]);
  const missing = result.missing;
  const total = selected.reduce((s, x) => s + x.comp.price * x.quantity, 0);

  const stockProblem = selected.find((x) => x.comp.stock <= 0 || x.quantity > x.comp.stock);
  const hasIncompatible = result.checks.some((c) => c.status === "incompatible") || result.overall === "incompatible";

  const effectiveStatus: Status | "incomplete" = hasIncompatible
    ? "incompatible"
    : missing.length > 0
      ? "incomplete"
      : result.checks.some((c) => c.status === "warning")
        ? "warning"
        : result.checks.some((c) => c.status === "verify")
          ? "verify"
          : "compatible";
  const meta = STATUS_META[effectiveStatus];
  const MetaIcon = meta.icon;

  const itemsPayload = selected.map(({ def, comp, quantity }) => ({ type: def.key, productId: comp.id, quantity }));
  const canAdd =
    itemsPayload.length > 0 && !hasIncompatible && !stockProblem && result.checks.length > 0 && result.overall !== "verify";

  async function addToCart() {
    if (!canAdd) return;
    setAdding(true);
    try {
      const c = await api<{ items: { quantity: number }[] }>("pc-builder/add-to-cart", { body: { items: itemsPayload } });
      const count = c.items.reduce((s, i) => s + i.quantity, 0);
      window.dispatchEvent(new CustomEvent("cart:count", { detail: count }));
      toast("Build added to cart");
      router.push("/cart");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setAdding(false);
    }
  }

  async function saveBuild() {
    if (!signedIn) {
      toast("Sign in to save your build", "info");
      router.push("/login?next=/pc-builder");
      return;
    }
    if (!itemsPayload.length) return toast("Add at least one component first", "err");
    if (buildName.trim().length < 2) return toast("Give your build a name (at least 2 characters)", "err");
    setSaving(true);
    try {
      const r = await api<{ id: string }>("pc-builder/builds", { body: { id: savedId, name: buildName.trim(), items: itemsPayload } });
      setSavedId(r.id);
      toast("Build saved to your account");
      router.replace(`/pc-builder?build=${r.id}`, { scroll: false });
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setSaving(false);
    }
  }

  async function copyShare() {
    const link = `${window.location.origin}/pc-builder?build=${shareCode}`;
    try {
      await navigator.clipboard.writeText(link);
      toast("Share link copied");
    } catch {
      toast(link, "info");
    }
  }

  const pickerDef = COMPONENT_TYPES.find((d) => d.key === pickerType);

  return (
    <div className="space-y-6">
      {/* Status header */}
      <div className="card p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start gap-5">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.cls}`}>
                <MetaIcon size={14} /> {meta.label}
              </span>
              {missing.length > 0 && (
                <span className="text-xs text-mute">Missing: {missing.join(", ")}</span>
              )}
            </div>
            <h2 className="text-xl font-bold text-ink">Build summary</h2>
            <p className="text-sm text-mute mt-1 leading-relaxed">{meta.detail}</p>

            {signedIn || initial ? (
              <div className="mt-4 flex flex-col sm:flex-row gap-2 max-w-xl">
                <label className="sr-only" htmlFor="build-name">Build name</label>
                <input
                  id="build-name"
                  className="input flex-1"
                  value={buildName}
                  maxLength={160}
                  onChange={(e) => setBuildName(e.target.value)}
                  placeholder="Build name"
                />
                <button type="button" className="btn btn-ghost shrink-0" onClick={() => void saveBuild()} disabled={saving || !itemsPayload.length}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {savedId ? "Update build" : "Save build"}
                </button>
              </div>
            ) : (
              <p className="text-xs text-mute mt-3">
                <Link href="/login?next=/pc-builder" className="text-accent font-medium hover:underline">Sign in</Link> to save and share your build.
              </p>
            )}

            {shareCode && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-mute">Share code:</span>
                <code className="rounded-md bg-card2 border border-line px-2 py-1 font-semibold text-ink">{shareCode}</code>
                <button type="button" onClick={() => void copyShare()} className="btn btn-ghost btn-sm">
                  <Copy size={13} /> Copy share link
                </button>
              </div>
            )}
          </div>

          <div className="lg:text-right shrink-0 lg:pl-6 lg:border-l lg:border-line">
            <p className="text-xs text-mute">Estimated total</p>
            <p className="text-3xl font-bold tracking-tight text-ink tabular-nums mt-1">{lkr(total)}</p>
            <p className="text-xs text-mute mt-1">{selected.length} of {COMPONENT_TYPES.length} component types selected</p>
            {selected.length > 0 && (
              <button type="button" onClick={resetBuild} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-mute hover:text-bad transition-colors">
                <RefreshCw size={13} /> Clear build
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
        {/* Component slots */}
        <div className="space-y-3 min-w-0">
          {COMPONENT_TYPES.map((def) => {
            const comp = parts[def.key];
            const quantity = qty[def.key] ?? 1;
            const maxQty = Math.max(1, Math.min(8, comp?.stock ?? 1));
            return (
              <div key={def.key} className={`card p-4 ${comp ? "" : "border-dashed"}`}>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className={`grid place-items-center w-10 h-10 rounded-xl shrink-0 ${comp ? "bg-ok/10 text-ok" : "bg-card2 text-mute"}`}>
                      {comp ? <CheckCircle2 size={19} /> : <Cpu size={18} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-medium text-mute">{def.label}</p>
                        <span className={`text-[10px] font-semibold rounded-full px-1.5 py-0.5 ${def.required ? "bg-accent/10 text-accent" : "bg-card2 text-mute"}`}>
                          {def.required ? "Required" : "Optional"}
                        </span>
                      </div>
                      {comp ? (
                        <>
                          <Link href={`/products/${comp.slug}`} className="block font-semibold text-sm text-ink hover:text-accent transition-colors truncate mt-0.5">
                            {comp.name}
                          </Link>
                          <p className="text-xs text-mute mt-0.5 truncate">
                            {[comp.brand, comp.sku].filter(Boolean).join(" · ") || "—"}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-mute mt-0.5">No {def.label.toLowerCase()} selected</p>
                      )}
                    </div>
                  </div>

                  {comp ? (
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <div className="relative w-14 h-14 rounded-lg bg-card2 overflow-hidden shrink-0 hidden sm:block">
                        {comp.image ? (
                          <SafeImage src={comp.image} alt={comp.name} className="object-contain p-1" sizes="56px" />
                        ) : (
                          <span className="grid place-items-center w-full h-full text-mute"><PackageOpen size={18} /></span>
                        )}
                      </div>
                      <div className="text-right mr-1">
                        <p className="text-sm font-semibold text-ink tabular-nums">{lkr(comp.price * quantity)}</p>
                        {comp.stock <= 0 ? (
                          <p className="text-[11px] text-bad">Out of stock</p>
                        ) : comp.stock <= 3 ? (
                          <p className="text-[11px] text-warn">Only {comp.stock} left</p>
                        ) : (
                          <p className="text-[11px] text-mute tabular-nums">{lkr(comp.price)} each</p>
                        )}
                      </div>
                      <div className="inline-flex items-center border border-line rounded-lg overflow-hidden bg-surface" role="group" aria-label={`Quantity for ${comp.name}`}>
                        <button
                          type="button"
                          className="w-8 h-8 grid place-items-center hover:bg-card2 disabled:opacity-40 transition"
                          disabled={quantity <= 1}
                          onClick={() => setQuantity(def.key, quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                        <button
                          type="button"
                          className="w-8 h-8 grid place-items-center hover:bg-card2 disabled:opacity-40 transition"
                          disabled={quantity >= maxQty || comp.stock <= 0}
                          onClick={() => setQuantity(def.key, quantity + 1)}
                          aria-label="Increase quantity"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openPicker(def.key)}>Replace</button>
                      <button
                        type="button"
                        onClick={() => removePart(def.key)}
                        className="grid place-items-center w-9 h-9 rounded-lg text-mute hover:text-bad hover:bg-bad/10 transition"
                        aria-label={`Remove ${comp.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => openPicker(def.key)}>
                      <Plus size={15} /> Choose {def.label.toLowerCase()}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky sidebar */}
        <aside className="lg:sticky lg:top-24 space-y-4">
          <div className="card overflow-hidden">
            <div className="relative aspect-[4/3] bg-gradient-to-br from-[#eef4ff] via-[#f8fafc] to-[#e2e8f0]">
              <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:18px_18px]" />
              <div className="pointer-events-none absolute left-1/2 bottom-[7%] h-[9%] w-[46%] -translate-x-1/2 rounded-[50%] bg-slate-900/25 blur-2xl" />
              <BuilderPreview className="absolute inset-0" parts={previewParts} status={effectiveStatus} />
            </div>
            <div className="border-t border-line px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-ink">3D build preview</p>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.cls}`}>
                  <MetaIcon size={12} /> {meta.label}
                </span>
              </div>
              <p className="text-[11px] text-mute mt-1 leading-relaxed">
                Illustrative view of your selected parts. Compatibility checks use manufacturer-verified data only.
              </p>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-semibold text-ink mb-4">Selected components</h3>
            {selected.length === 0 ? (
              <div className="text-center py-5">
                <PackageOpen size={28} className="text-mute mx-auto mb-2" />
                <p className="text-sm text-mute">Choose a processor or motherboard to begin your build.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line text-sm mb-4">
                {selected.map(({ def, comp, quantity }) => (
                  <li key={def.key} className="flex items-start justify-between gap-3 py-2 first:pt-0">
                    <div className="min-w-0">
                      <p className="text-[11px] text-mute">{def.label}</p>
                      <p className="font-medium text-ink truncate">{comp.name}</p>
                      {quantity > 1 && <p className="text-[11px] text-mute">Qty {quantity}</p>}
                    </div>
                    <span className="font-medium text-ink tabular-nums shrink-0">{lkr(comp.price * quantity)}</span>
                  </li>
                ))}
              </ul>
            )}

            {missing.length > 0 && selected.length > 0 && (
              <div className="rounded-lg border border-warn/30 bg-warn/[0.07] px-3 py-2.5 text-xs text-ink mb-4">
                Still needed: <span className="font-medium">{missing.join(", ")}</span>
              </div>
            )}

            {stockProblem && (
              <div className="flex items-start gap-2 rounded-lg border border-bad/30 bg-bad/[0.06] px-3 py-2.5 text-xs text-ink mb-4">
                <AlertTriangle size={14} className="text-bad mt-0.5 shrink-0" />
                <span><span className="font-medium">{stockProblem.comp.name}</span> does not have enough stock for the selected quantity.</span>
              </div>
            )}

            <div className="flex justify-between items-center border-t border-line pt-3 mb-4">
              <span className="font-semibold text-ink">Estimated total</span>
              <span className="text-xl font-bold text-ink tabular-nums">{lkr(total)}</span>
            </div>

            <button type="button" className="btn btn-primary w-full" disabled={!canAdd || adding} onClick={() => void addToCart()}>
              {adding ? <Loader2 size={16} className="animate-spin" /> : <ShoppingCart size={16} />}
              {hasIncompatible ? "Fix compatibility issues" : stockProblem ? "Adjust quantities" : "Add build to cart"}
            </button>
            {!canAdd && !hasIncompatible && !stockProblem && (
              <p className="text-[11px] text-mute mt-2 text-center">
                {result.overall === "verify"
                  ? "Verify all selected product specifications before adding this build to your cart."
                  : selected.length === 0
                    ? "Select components to add them to your cart."
                    : "Select at least two compatible components to add the build."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button type="button" className="btn btn-ghost btn-sm" disabled={!itemsPayload.length || saving} onClick={() => void saveBuild()}>
                {savedId ? <Save size={14} /> : signedIn ? <Save size={14} /> : <Share2 size={14} />}
                {savedId ? "Update" : "Save build"}
              </button>
              <Link href="/quotation" className="btn btn-ghost btn-sm">
                Request quote
              </Link>
            </div>
          </div>

          {/* Compatibility */}
          <div className="card p-5">
            <h3 className="font-semibold text-ink mb-1">Compatibility check</h3>
            <p className="text-xs text-mute mb-3">Checks use manufacturer-verified product data only.</p>
            {result.checks.length === 0 ? (
              <p className="text-sm text-mute">Add components to see socket, memory, clearance, power and connector checks.</p>
            ) : (
              <div className="space-y-2">
                {result.checks.map((c) => {
                  const st = CHECK_STYLE[c.status];
                  const Icon = st.icon;
                  return (
                    <div key={c.rule} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 ${st.cls}`}>
                      <Icon size={15} className={`${st.iconCls} shrink-0 mt-0.5`} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink">{c.rule}</p>
                        <p className="text-xs text-mute mt-0.5 leading-relaxed">{c.message}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {result.checks.length > 0 && (
              <div className="mt-4 pt-3 border-t border-line grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-mute">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-ok" /> Passed: {result.checks.filter((c) => c.status === "compatible").length}</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-warn" /> Warnings / verify: {result.checks.filter((c) => c.status === "warning" || c.status === "verify").length}</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-bad" /> Conflicts: {result.checks.filter((c) => c.status === "incompatible").length}</span>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Component picker modal */}
      <Modal
        open={!!pickerType}
        onClose={() => setPickerType(null)}
        title={pickerDef ? `Choose ${pickerDef.label.toLowerCase()}` : "Choose component"}
        wide
      >
        <div className="space-y-4">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input
              className="input pl-9"
              placeholder={`Search ${pickerDef?.label.toLowerCase() ?? "components"} by name or brand…`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              aria-label="Search components"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-mute hover:text-ink"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {optError && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-bad/30 bg-bad/10 px-3 py-2.5 text-sm text-ink">
              <span>{optError}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => pickerType && void loadOptions(pickerType, search)}>Retry</button>
            </div>
          )}

          {optLoading ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl border border-line p-3">
                  <div className="skeleton w-14 h-14 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-2/3" />
                    <div className="skeleton h-3 w-1/3" />
                  </div>
                  <div className="skeleton h-5 w-20" />
                </div>
              ))}
            </div>
          ) : options.length === 0 && !optError ? (
            <div className="text-center py-8">
              <PackageOpen size={30} className="text-mute mx-auto mb-2" />
              <p className="text-sm font-medium text-ink">No compatible products found</p>
              <p className="text-xs text-mute mt-1">
                {search ? `No ${pickerDef?.label.toLowerCase()} match “${search}”. Try a different search.` : `There are no ${pickerDef?.label.toLowerCase()} products available right now.`}
              </p>
            </div>
          ) : (
            <ul className="space-y-2 max-h-[55vh] overflow-y-auto pr-1 -mr-1">
              {options.map((c) => {
                const isSelected = parts[pickerType ?? ""]?.id === c.id;
                const hints = (SPEC_HINTS[pickerType ?? ""] ?? []).filter((k) => c.specs?.[k]).slice(0, 3);
                const out = Number(c.stock) <= 0;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      disabled={out}
                      onClick={() => pickerType && choose(pickerType, c)}
                      className={`w-full text-left flex items-center gap-3 rounded-xl border p-3 transition ${
                        isSelected
                          ? "border-accent bg-accent/5 ring-1 ring-accent"
                          : out
                            ? "border-line bg-card2 opacity-60 cursor-not-allowed"
                            : "border-line hover:border-accent/50 hover:bg-card2/60"
                      }`}
                    >
                      <span className="relative w-14 h-14 rounded-lg bg-card2 overflow-hidden shrink-0">
                        {c.image ? (
                          <SafeImage src={c.image} alt="" className="object-contain p-1" sizes="56px" />
                        ) : (
                          <span className="grid place-items-center w-full h-full text-mute"><PackageOpen size={18} /></span>
                        )}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-ink truncate">{c.name}</span>
                        <span className="block text-xs text-mute truncate mt-0.5">
                          {[c.brand, c.sku].filter(Boolean).join(" · ")}
                        </span>
                        {c.verification_status !== "verified" && (
                          <span className="badge mt-1 !border-warn/40 !text-warn !bg-warn/10">Specifications need review</span>
                        )}
                        {hints.length > 0 && (
                          <span className="flex flex-wrap gap-1 mt-1.5">
                            {hints.map((k) => (
                              <span key={k} className="text-[10px] rounded bg-card2 border border-line px-1.5 py-0.5 text-mute">
                                {k}: <span className="text-ink font-medium">{c.specs[k]}</span>
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block text-sm font-semibold text-ink tabular-nums">{lkr(Number(c.price))}</span>
                        <span className={`block text-[11px] mt-0.5 ${out ? "text-bad" : Number(c.stock) <= 3 ? "text-warn" : "text-ok"}`}>
                          {out ? "Out of stock" : Number(c.stock) <= 3 ? `Only ${c.stock} left` : "In stock"}
                        </span>
                        {isSelected && <span className="text-[11px] text-accent font-medium">Selected</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>
    </div>
  );
}
