"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Search,
  Upload,
  CheckCircle2,
  XCircle,
  Trash2,
  Star,
  RefreshCw,
  AlertTriangle,
  ImageOff,
  ChevronLeft,
  ChevronRight,
  Download,
  Ban,
  FileText,
} from "lucide-react";
import { api, toast, ApiButton } from "@/components/client";

/* ───────────── Types (mirror the API payloads) ───────────── */

type Stats = {
  total: number;
  approved: number;
  pending: number;
  missing: number;
  broken: number;
  rejected: number;
  found: number;
  pending_images: number;
  candidates: number;
};

type ProductRow = {
  id: string;
  sku: string;
  name: string;
  model_number: string | null;
  product_status: string;
  brand: string | null;
  category: string | null;
  bucket: string;
  image_count: number;
  approved_count: number;
  pending_count: number;
  primary_image: string | null;
};

type ImageRecord = {
  id: string;
  image_url: string;
  alt_text: string | null;
  display_order: number;
  status: string;
  source: string;
  provider: string | null;
  source_url: string | null;
  width: number | null;
  height: number | null;
  license: string | null;
  license_url: string | null;
  attribution: string | null;
  last_error: string | null;
  checked_at: string | null;
};

type Candidate = {
  id: string;
  url: string;
  thumb_url: string | null;
  title: string | null;
  provider: string;
  query: string;
  width: number | null;
  height: number | null;
  license: string | null;
  license_url: string | null;
  attribution: string | null;
  source_page: string | null;
};

type SearchItem = {
  provider: string;
  url: string;
  thumb: string;
  width: number | null;
  height: number | null;
  title: string | null;
  license: string | null;
  licenseUrl: string | null;
  attribution: string | null;
  sourcePage: string | null;
};

type Detail = {
  product: {
    id: string;
    sku: string;
    name: string;
    model_number: string | null;
    brand: string | null;
    category: string | null;
    bucket: string;
    image_status: string;
  };
  images: ImageRecord[];
  candidates: Candidate[];
  queries: string[];
};

type ImportRow = {
  line: number;
  sku: string;
  name: string;
  brand: string;
  model: string;
  main: string;
  gallery: string[];
  alt: string;
  productId: string | null;
  productName: string | null;
  errors: string[];
  warnings: string[];
};

type Job = {
  id: string;
  kind: string;
  status: string;
  total: number;
  succeeded: number;
  failed: number;
  details: unknown;
  created_at: string;
};

/* ───────────── Small presentational helpers ───────────── */

const BUCKETS: { key: string; label: string; cls: string }[] = [
  { key: "approved", label: "Approved", cls: "bg-emerald-100 text-emerald-700" },
  { key: "pending_review", label: "Pending review", cls: "bg-amber-100 text-amber-700" },
  { key: "found", label: "Image found", cls: "bg-sky-100 text-sky-700" },
  { key: "missing", label: "Missing image", cls: "bg-rose-100 text-rose-600" },
  { key: "broken", label: "Broken image", cls: "bg-orange-100 text-orange-700" },
  { key: "rejected", label: "Rejected", cls: "bg-zinc-200 text-zinc-600" },
];

function BucketBadge({ bucket }: { bucket: string }) {
  const b = BUCKETS.find((x) => x.key === bucket) ?? BUCKETS[5];
  return <span className={`badge ${b.cls} whitespace-nowrap`}>{b.label}</span>;
}

function Thumb({ src, alt, size = "w-12 h-12" }: { src: string | null; alt: string; size?: string }) {
  if (!src) {
    return (
      <span className={`${size} grid place-items-center rounded-md bg-zinc-100 text-zinc-400 shrink-0`} aria-label="No image">
        <ImageOff size={16} />
      </span>
    );
  }
  return (
    <span className={`${size} relative block rounded-md overflow-hidden bg-zinc-100 shrink-0`}>
      <Image src={src} alt={alt} fill sizes="48px" unoptimized={/^https?:\/\//i.test(src)} className="object-cover" />
    </span>
  );
}

function Spinner() {
  return <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin align-[-2px]" />;
}

/** Preview thumbnail that degrades to a readable note instead of a broken image. */
function PreviewImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="flex items-center justify-center w-full h-full bg-zinc-100 text-[11px] text-mute text-center p-2">
        Preview unavailable — the source host did not serve this image. You can still assign it; if the download fails you will see the exact reason.
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(max-width: 640px) 90vw, 30vw"
      unoptimized
      className="object-contain"
      onError={() => setFailed(true)}
    />
  );
}

function StatCard({ label, value, tone, onClick, active }: { label: string; value: number; tone: string; onClick?: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`card p-4 text-left transition ${active ? "ring-2 ring-accent" : "hover:-translate-y-0.5"}`}
    >
      <div className={`text-2xl font-bold ${tone}`}>{value}</div>
      <div className="text-xs text-mute mt-1">{label}</div>
    </button>
  );
}

/* ───────────── Product image manager (per-product drawer) ───────────── */

function ProductManager({
  productId,
  onClose,
  onChanged,
}: {
  productId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [provider, setProvider] = useState<"auto" | "openverse" | "wikimedia">("auto");
  const [results, setResults] = useState<SearchItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [approveOnUse, setApproveOnUse] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<Detail>(`admin/images/detail/${productId}`);
      setDetail(d);
      if (!query) setQuery(d.queries[0] ?? d.product.name);
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }, [productId, query]);

  useEffect(() => {
    // Data fetch on mount: loading state is transient by design.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const runSearch = async () => {
    setSearching(true);
    try {
      const r = await api<{ query: string; items: SearchItem[]; notes?: string[] }>(
        `admin/images/search?q=${encodeURIComponent(query)}&provider=${provider}&productId=${productId}`,
      );
      setResults(r.items);
      if (r.notes?.length) toast(r.notes.join(" · "), "info");
      if (!r.items.length) toast("No licensed images found — try the full model number or upload your own photo", "info");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setSearching(false);
    }
  };

  const act = async (imageId: string, action: string, altText?: string) => {
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; status: string; error?: string }>("admin/images/image-action", {
        body: { imageId, action, altText: altText ?? null },
      });
      toast(
        action === "check" ? (r.ok === false ? `Broken: ${r.error}` : "Link verified") : `Image ${r.status}`,
        r.ok === false ? "err" : "ok",
      );
      await load();
      onChanged();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const applyCandidate = async (item: SearchItem | Candidate, role: "primary" | "gallery") => {
    setBusy(true);
    try {
      const body =
        "provider" in item && "thumb" in item
          ? {
              productId,
              url: item.url,
              fallbackUrl: item.thumb,
              role,
              approve: approveOnUse,
              provider: item.provider,
              license: item.license,
              licenseUrl: item.licenseUrl,
              attribution: item.attribution,
              sourcePage: item.sourcePage,
            }
          : {
              productId,
              url: item.url,
              fallbackUrl: item.thumb_url,
              role,
              approve: approveOnUse,
              provider: item.provider,
              license: item.license,
              licenseUrl: item.license_url,
              attribution: item.attribution,
              sourcePage: item.source_page,
            };
      const r = await api<{ dedup: boolean; status: string }>("admin/images/assign", { body });
      toast(r.dedup ? "Already stored for this product (duplicate ignored)" : `Image saved as ${r.status.replace("_", " ")}`);
      await load();
      onChanged();
    } catch (e) {
      // Never breaks the page: assignment failures are reported inline.
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const dismissCandidate = async (candidateId: string) => {
    try {
      await api("admin/images/candidate-action", { body: { candidateId, action: "dismiss" } });
      await load();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const upload = async (file: File) => {
    const form = new FormData();
    form.set("file", file);
    form.set("productId", productId);
    form.set("approve", "false");
    setBusy(true);
    try {
      const r = await api<{ url: string; status?: string }>("admin/images/upload", { form });
      toast(r.status ? `Uploaded — ${r.status.replace("_", " ")}` : "Uploaded for review");
      await load();
      onChanged();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  if (!detail) {
    return (
      <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center">
        <div className="card p-6 text-sm text-mute flex items-center gap-2">
          <Spinner /> Loading product images…
        </div>
      </div>
    );
  }

  const p = detail.product;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 overflow-y-auto p-3 sm:p-6" role="dialog" aria-label={`Images for ${p.name}`}>
      <div className="mx-auto max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden">
        <header className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-line">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold truncate">{p.name}</h2>
              <BucketBadge bucket={p.bucket} />
            </div>
            <p className="text-xs text-mute mt-1 mono">
              {p.sku}
              {p.brand ? ` · ${p.brand}` : ""}
              {p.model_number ? ` · Model ${p.model_number}` : ""}
            </p>
          </div>
          <button className="btn btn-ghost btn-sm shrink-0" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="p-4 sm:p-5 grid gap-6">
          {/* ── Current images ── */}
          <section className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-sm">
                Stored images <span className="text-mute font-normal">({detail.images.length})</span>
              </h3>
              <div className="flex items-center gap-2">
                <label className="btn btn-ghost btn-sm cursor-pointer">
                  <Upload size={14} /> Upload image
                  <input
                    ref={fileRef}
                    type="file"
                    className="sr-only"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void upload(f);
                    }}
                  />
                </label>
              </div>
            </div>

            {!detail.images.length && (
              <p className="text-sm text-mute bg-zinc-50 rounded-lg p-4">
                No images yet. Search below with the exact model number, or upload a photo of the product.
              </p>
            )}

            <ul className="grid gap-3 sm:grid-cols-2">
              {detail.images.map((img) => (
                <li key={img.id} className="card p-3 flex gap-3 items-start">
                  <span className="relative block w-24 h-24 rounded-lg overflow-hidden bg-zinc-100 shrink-0">
                    <Image
                      src={img.image_url}
                      alt={img.alt_text ?? p.name}
                      fill
                      sizes="96px"
                      unoptimized={/^https?:\/\//i.test(img.image_url)}
                      className="object-cover"
                    />
                  </span>
                  <div className="min-w-0 flex-1 grid gap-1.5 content-start">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`badge ${
                          img.status === "approved"
                            ? "bg-emerald-100 text-emerald-700"
                            : img.status === "pending_review"
                              ? "bg-amber-100 text-amber-700"
                              : img.status === "broken"
                                ? "bg-orange-100 text-orange-700"
                                : "bg-zinc-200 text-zinc-600"
                        }`}
                      >
                        {img.status === "pending_review" ? "Pending review" : img.status}
                      </span>
                      {img.display_order === 0 && img.status === "approved" && <span className="badge bg-accent text-white">Primary</span>}
                      <span className="text-[11px] text-mute">{img.source}</span>
                    </div>
                    <p className="text-[11px] text-mute truncate" title={img.image_url}>
                      {img.image_url}
                    </p>
                    {img.width && img.height && (
                      <p className="text-[11px] text-mute">
                        {img.width}×{img.height}
                        {img.license ? ` · ${img.license}` : ""}
                      </p>
                    )}
                    {img.last_error && <p className="text-[11px] text-orange-600 truncate">{img.last_error}</p>}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {img.status !== "approved" && (
                        <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(img.id, "approve")}>
                          <CheckCircle2 size={13} /> Approve
                        </button>
                      )}
                      {img.status === "approved" && img.display_order !== 0 && (
                        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(img.id, "primary")}>
                          <Star size={13} /> Primary
                        </button>
                      )}
                      {img.status !== "rejected" && (
                        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(img.id, "reject")}>
                          <XCircle size={13} /> Reject
                        </button>
                      )}
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(img.id, "check")}>
                        <RefreshCw size={13} /> Check link
                      </button>
                      <ApiButton
                        path="admin/images/image-action"
                        body={{ imageId: img.id, action: "delete" }}
                        confirm="Delete this image record? The stored file is kept for other products."
                        className="btn btn-ghost btn-sm text-rose-600"
                        success="Image removed"
                        refresh={false}
                      >
                        <Trash2 size={13} />
                      </ApiButton>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* ── Search ── */}
          <section className="grid gap-3 border-t border-line pt-5">
            <h3 className="font-semibold text-sm">Find an image for this exact model</h3>
            <p className="text-xs text-mute">
              Searches open, commercially-licensed catalogues (Openverse, Wikimedia Commons) — never Google or random sites. Results stay temporary until you assign one; it is
              downloaded to permanent storage on assignment and needs approval before it appears on the storefront.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                className="input flex-1 min-w-[240px]"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. ASUS ROG Strix GeForce RTX 5080 OC 16GB"
                aria-label="Image search query"
              />
              <select className="input w-auto" value={provider} onChange={(e) => setProvider(e.target.value as typeof provider)} aria-label="Provider">
                <option value="auto">All providers</option>
                <option value="openverse">Openverse</option>
                <option value="wikimedia">Wikimedia Commons</option>
              </select>
              <button className="btn btn-primary" onClick={runSearch} disabled={searching || query.trim().length < 3}>
                {searching ? <Spinner /> : <Search size={15} />} Search
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-mute w-fit">
              <input type="checkbox" checked={approveOnUse} onChange={(e) => setApproveOnUse(e.target.checked)} />
              Approve immediately when I use a result (otherwise it is saved as pending review)
            </label>

            {results && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((r) => (
                  <article key={r.url} className="card p-3 grid gap-2 content-start">
                    <span className="relative block w-full aspect-[4/3] rounded-lg overflow-hidden bg-zinc-100">
                      <PreviewImage src={r.thumb} alt={r.title ?? `Search result from ${r.provider}`} />
                    </span>
                    <p className="text-xs line-clamp-2 min-h-[2rem]" title={r.title ?? ""}>
                      {r.title ?? "Untitled"}
                    </p>
                    <p className="text-[11px] text-mute">
                      {r.provider} · {r.license ?? "unknown licence"}
                      {r.width && r.height ? ` · ${r.width}×${r.height}` : ""}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => applyCandidate(r, "primary")}>
                        {busy ? <Spinner /> : <CheckCircle2 size={13} />} Use as primary
                      </button>
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => applyCandidate(r, "gallery")}>
                        Add to gallery
                      </button>
                    </div>
                  </article>
                ))}
                {!results.length && <p className="text-sm text-mute">No results. Try the full model number, or upload your own photo.</p>}
              </div>
            )}
          </section>

          {/* ── Saved candidates ── */}
          {detail.candidates.length > 0 && (
            <section className="grid gap-3 border-t border-line pt-5">
              <h3 className="font-semibold text-sm">
                Saved results <span className="text-mute font-normal">(kept for 7 days, never shown to customers)</span>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {detail.candidates.map((c) => (
                  <article key={c.id} className="card p-3 grid gap-2 content-start">
                    <span className="relative block w-full aspect-[4/3] rounded-lg overflow-hidden bg-zinc-100">
                      <PreviewImage src={c.thumb_url ?? c.url} alt={c.title ?? "Saved search result"} />
                    </span>
                    <p className="text-xs line-clamp-2 min-h-[2rem]">{c.title ?? "Untitled"}</p>
                    <p className="text-[11px] text-mute">
                      {c.provider} · {c.license ?? "unknown licence"} · query “{c.query}”
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => applyCandidate(c, "primary")}>
                        Use as primary
                      </button>
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => applyCandidate(c, "gallery")}>
                        Add to gallery
                      </button>
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => dismissCandidate(c.id)}>
                        <Ban size={13} /> Dismiss
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────── CSV import ───────────── */

function CsvImport({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [approve, setApprove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ total: number; succeeded: number; failed: number; results: { line: number; sku: string; status: string; message: string }[] } | null>(null);

  const preview = async () => {
    setBusy(true);
    setResult(null);
    try {
      const r = await api<{ token: string; rows: ImportRow[] }>("admin/images/import", { body: { csv: text } });
      setToken(r.token);
      setRows(r.rows);
      setSelected(new Set(r.rows.filter((x) => !x.errors.length).map((x) => x.line)));
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!token) return;
    setBusy(true);
    try {
      const r = await api<{ total: number; succeeded: number; failed: number; results: { line: number; sku: string; status: string; message: string }[] }>(
        "admin/images/import-commit",
        { body: { token, lines: [...selected], approve } },
      );
      setResult(r);
      setToken(null);
      setRows([]);
      toast(`${r.succeeded} imported, ${r.failed} failed`, r.failed ? "info" : "ok");
      onDone();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const valid = rows.filter((r) => !r.errors.length).length;

  return (
    <section className="card p-4 sm:p-5 grid gap-3">
      <h3 className="font-semibold text-sm flex items-center gap-2">
        <FileText size={15} /> CSV import
      </h3>
      <p className="text-xs text-mute">
        Columns: <span className="mono">SKU</span>, <span className="mono">Product name</span>, <span className="mono">Brand</span>, <span className="mono">Model</span>,{" "}
        <span className="mono">Main image URL</span>, <span className="mono">Gallery image URLs</span> (separate with |). Everything is validated before anything is saved.
      </p>
      <textarea
        className="input font-mono text-xs min-h-[110px]"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setToken(null);
          setRows([]);
        }}
        placeholder={"SKU,Main image URL,Gallery image URLs\nGPU-001,https://example.com/1.jpg,https://example.com/2.jpg|https://example.com/3.jpg"}
        aria-label="CSV content"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-ghost" onClick={preview} disabled={busy || text.trim().length < 10}>
          {busy && !token ? <Spinner /> : <Search size={15} />} Validate preview
        </button>
        {token && (
          <>
            <label className="flex items-center gap-2 text-xs text-mute">
              <input type="checkbox" checked={approve} onChange={(e) => setApprove(e.target.checked)} />
              Approve imported images immediately
            </label>
            <button className="btn btn-primary" onClick={commit} disabled={busy || !selected.size}>
              {busy ? <Spinner /> : <Download size={15} />} Import {selected.size} row{selected.size === 1 ? "" : "s"}
            </button>
            <span className="text-xs text-mute">
              {valid} of {rows.length} rows valid
            </span>
          </>
        )}
      </div>

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-line rounded-lg max-h-80 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 sticky top-0">
              <tr>
                <th className="th w-8" />
                <th className="th">Line</th>
                <th className="th">Matched product</th>
                <th className="th">Images</th>
                <th className="th">Validation</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.line} className={r.errors.length ? "bg-rose-50" : ""}>
                  <td className="td">
                    <input
                      type="checkbox"
                      disabled={!!r.errors.length}
                      checked={selected.has(r.line)}
                      onChange={(e) => {
                        const next = new Set(selected);
                        e.target.checked ? next.add(r.line) : next.delete(r.line);
                        setSelected(next);
                      }}
                      aria-label={`Select line ${r.line}`}
                    />
                  </td>
                  <td className="td mono">{r.line}</td>
                  <td className="td">
                    {r.productName ? (
                      <>
                        {r.productName} <span className="text-mute mono">{r.sku}</span>
                      </>
                    ) : (
                      <span className="text-mute">{r.sku || r.name || "—"}</span>
                    )}
                  </td>
                  <td className="td mono text-[11px]">{1 + r.gallery.length}</td>
                  <td className="td">
                    {r.errors.length ? (
                      <span className="text-rose-600">{r.errors.join("; ")}</span>
                    ) : r.warnings.length ? (
                      <span className="text-amber-600">{r.warnings.join("; ")}</span>
                    ) : (
                      <span className="text-emerald-600">Ready</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result && (
        <div className="rounded-lg border border-line p-3 text-xs grid gap-1">
          <p className="font-medium">
            Import finished: {result.succeeded} succeeded, {result.failed} failed (of {result.total})
          </p>
          <ul className="grid gap-1 max-h-48 overflow-y-auto">
            {result.results.map((r) => (
              <li key={r.line} className={r.status === "ok" ? "text-emerald-600" : "text-rose-600"}>
                <span className="mono">L{r.line}</span> {r.sku}: {r.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ───────────── Main manager page component ───────────── */

export function ImageManager() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{ total: number; ok: number; broken: number; brokenDetails: { url: string; error: string }[] } | null>(null);
  const [bulkResult, setBulkResult] = useState<{ total: number; succeeded: number; failed: number; details: { sku: string; query: string; found: number; error?: string }[] } | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [showImport, setShowImport] = useState(false);

  const load = useCallback(async (p = page, s = status, q = term) => {
    setLoading(true);
    try {
      const [st, list] = await Promise.all([
        api<Stats>("admin/images/stats"),
        api<{ rows: ProductRow[]; total: number; pages: number }>(
          `admin/images/list?page=${p}&status=${encodeURIComponent(s)}&q=${encodeURIComponent(q)}`,
        ),
      ]);
      setStats(st);
      setRows(list.rows);
      setTotal(list.total);
      setPages(list.pages);
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setLoading(false);
    }
  }, [page, status, term]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status, term]);

  useEffect(() => {
    api<Job[]>("admin/images/jobs").then(setJobs).catch(() => {});
  }, []);

  const refreshAll = useCallback(() => {
    void load(page, status, term);
    api<Job[]>("admin/images/jobs").then(setJobs).catch(() => {});
  }, [load, page, status, term]);

  const runVerify = async () => {
    setBusy(true);
    setVerifyResult(null);
    try {
      const r = await api<{ total: number; ok: number; broken: number; brokenDetails: { url: string; error: string }[] }>("admin/images/verify", {
        body: { productIds: checked.size ? [...checked] : undefined },
      });
      setVerifyResult(r);
      toast(r.broken ? `${r.broken} broken link(s) found` : "All checked links are healthy", r.broken ? "info" : "ok");
      refreshAll();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const runBulkSearch = async () => {
    if (!checked.size) return;
    setBusy(true);
    setBulkResult(null);
    try {
      const r = await api<{ total: number; succeeded: number; failed: number; details: { sku: string; query: string; found: number; error?: string }[] }>(
        "admin/images/bulk-search",
        { body: { productIds: [...checked] } },
      );
      setBulkResult(r);
      toast(`Search finished: ${r.succeeded} with results, ${r.failed} without`, "info");
      refreshAll();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string) => {
    const next = new Set(checked);
    next.has(id) ? next.delete(id) : next.add(id);
    setChecked(next);
  };

  const allOnPageChecked = rows.length > 0 && rows.every((r) => checked.has(r.id));

  const statusTabs = useMemo(
    () => [
      { key: "all", label: "All", n: stats?.total ?? 0 },
      { key: "approved", label: "Approved", n: stats?.approved ?? 0 },
      { key: "pending_review", label: "Pending", n: stats?.pending ?? 0 },
      { key: "found", label: "Found", n: stats?.found ?? 0 },
      { key: "missing", label: "Missing", n: stats?.missing ?? 0 },
      { key: "broken", label: "Broken", n: stats?.broken ?? 0 },
      { key: "rejected", label: "Rejected", n: stats?.rejected ?? 0 },
    ],
    [stats],
  );

  return (
    <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
      {/* Stats */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Products" value={stats?.total ?? 0} tone="text-ink" active={status === "all"} onClick={() => { setStatus("all"); setPage(1); }} />
        <StatCard label="Approved" value={stats?.approved ?? 0} tone="text-emerald-600" active={status === "approved"} onClick={() => { setStatus("approved"); setPage(1); }} />
        <StatCard label="Pending review" value={stats?.pending ?? 0} tone="text-amber-600" active={status === "pending_review"} onClick={() => { setStatus("pending_review"); setPage(1); }} />
        <StatCard label="Missing image" value={stats?.missing ?? 0} tone="text-rose-600" active={status === "missing"} onClick={() => { setStatus("missing"); setPage(1); }} />
        <StatCard label="Broken image" value={stats?.broken ?? 0} tone="text-orange-600" active={status === "broken"} onClick={() => { setStatus("broken"); setPage(1); }} />
        <StatCard label="Found (waiting)" value={stats?.found ?? 0} tone="text-sky-600" active={status === "found"} onClick={() => { setStatus("found"); setPage(1); }} />
      </section>

      {/* Toolbar */}
      <section className="card p-4 grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <form
            className="flex gap-2 flex-1 min-w-[240px]"
            onSubmit={(e) => {
              e.preventDefault();
              setTerm(search);
              setPage(1);
            }}
          >
            <input
              className="input flex-1"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, SKU, model number or brand…"
              aria-label="Search products"
            />
            <button className="btn btn-ghost" type="submit">
              <Search size={15} /> Search
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={() => setShowImport((v) => !v)}>
              <FileText size={15} /> {showImport ? "Hide CSV import" : "CSV import"}
            </button>
            <button className="btn btn-ghost" onClick={runVerify} disabled={busy}>
              {busy ? <Spinner /> : <RefreshCw size={15} />} Check links{checked.size ? ` (${checked.size})` : ""}
            </button>
            <button className="btn btn-primary" onClick={runBulkSearch} disabled={busy || !checked.size}>
              {busy ? <Spinner /> : <Search size={15} />} Search images for selected{checked.size ? ` (${checked.size})` : ""}
            </button>
            {checked.size > 0 && (
              <button className="btn btn-ghost" onClick={() => setChecked(new Set())}>
                Clear selection
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {statusTabs.map((t) => (
            <button
              key={t.key}
              className={`badge cursor-pointer ${status === t.key ? "bg-accent text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"}`}
              onClick={() => {
                setStatus(t.key);
                setPage(1);
              }}
            >
              {t.label} {t.n}
            </button>
          ))}
        </div>

        {showImport && <CsvImport onDone={refreshAll} />}
      </section>

      {/* Results of last bulk runs */}
      {verifyResult && (
        <section className="card p-4 text-sm grid gap-2">
          <h3 className="font-semibold flex items-center gap-2">
            <AlertTriangle size={15} /> Link check: {verifyResult.total} checked, {verifyResult.ok} healthy, {verifyResult.broken} broken
          </h3>
          {verifyResult.brokenDetails.length > 0 && (
            <ul className="grid gap-1 text-xs max-h-40 overflow-y-auto">
              {verifyResult.brokenDetails.map((b) => (
                <li key={b.url} className="text-orange-700 truncate">
                  <span className="mono">{b.url}</span> — {b.error}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {bulkResult && (
        <section className="card p-4 text-sm grid gap-2">
          <h3 className="font-semibold">
            Bulk search: {bulkResult.succeeded} product(s) with results, {bulkResult.failed} without
          </h3>
          <ul className="grid gap-1 text-xs max-h-40 overflow-y-auto">
            {bulkResult.details.map((d) => (
              <li key={d.sku} className={d.error ? "text-rose-600" : "text-emerald-600"}>
                <span className="mono">{d.sku}</span> — “{d.query}” → {d.error ?? `${d.found} new result(s)`}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Product list */}
      <section className="card overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              <th className="th w-10">
                <input
                  type="checkbox"
                  aria-label="Select all on page"
                  checked={allOnPageChecked}
                  onChange={(e) => {
                    const next = new Set(checked);
                    rows.forEach((r) => (e.target.checked ? next.add(r.id) : next.delete(r.id)));
                    setChecked(next);
                  }}
                />
              </th>
              <th className="th">Image</th>
              <th className="th">Product</th>
              <th className="th">Status</th>
              <th className="th text-right">Images</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody>
            {loading && !rows.length ? (
              <tr>
                <td className="td text-mute" colSpan={6}>
                  <span className="flex items-center gap-2">
                    <Spinner /> Loading products…
                  </span>
                </td>
              </tr>
            ) : !rows.length ? (
              <tr>
                <td className="td text-mute" colSpan={6}>
                  No products match this filter.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className={checked.has(r.id) ? "bg-accent/5" : ""}>
                  <td className="td">
                    <input type="checkbox" checked={checked.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.name}`} />
                  </td>
                  <td className="td">
                    <Thumb src={r.primary_image} alt={r.name} />
                  </td>
                  <td className="td">
                    <div className="font-medium leading-tight">{r.name}</div>
                    <div className="text-[11px] text-mute mono">
                      {r.sku}
                      {r.model_number ? ` · ${r.model_number}` : ""}
                      {r.brand ? ` · ${r.brand}` : ""}
                    </div>
                  </td>
                  <td className="td">
                    <BucketBadge bucket={r.bucket} />
                  </td>
                  <td className="td text-right mono text-xs">
                    {r.approved_count}
                    {r.pending_count ? ` + ${r.pending_count} pending` : ""}
                  </td>
                  <td className="td text-right whitespace-nowrap">
                    <button className="btn btn-ghost btn-sm" onClick={() => setOpenId(r.id)}>
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <div className="flex items-center justify-between gap-3 p-3 border-t border-line text-sm">
          <span className="text-mute text-xs">
            {total} product{total === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              <ChevronLeft size={14} /> Prev
            </button>
            <span className="text-xs text-mute mono">
              {page}/{pages}
            </span>
            <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Job history */}
      {jobs.length > 0 && (
        <section className="card p-4">
          <h3 className="font-semibold text-sm mb-2">Recent batch operations</h3>
          <ul className="grid gap-1 text-xs">
            {jobs.slice(0, 8).map((j) => (
              <li key={j.id} className="flex flex-wrap items-center gap-2 text-mute">
                <span className="mono">{new Date(j.created_at).toLocaleString()}</span>
                <span className="badge bg-zinc-100 text-zinc-600">{j.kind}</span>
                <span className={j.failed ? "text-amber-600" : "text-emerald-600"}>
                  {j.succeeded}/{j.total} ok{j.failed ? `, ${j.failed} failed` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {openId && <ProductManager productId={openId} onClose={() => setOpenId(null)} onChanged={refreshAll} />}
    </div>
  );
}
