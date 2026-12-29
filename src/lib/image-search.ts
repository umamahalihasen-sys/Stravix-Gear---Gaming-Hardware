/**
 * Product image search.
 *
 * Providers are open/licensed catalogues that permit automated access and commercial reuse:
 *   - Openverse  (api.openverse.org) — aggregates CC0/PDM/CC-BY/CC-BY-SA media; filtered to
 *     `license_type=commercial,modification` so only commercially reusable results are returned.
 *   - Wikimedia Commons (commons.wikimedia.org API) — freely licensed product photography.
 *
 * Both are called server-side only: API keys (optional, OPENVERSE_API_KEY) never reach the
 * browser. Results carry licence + attribution metadata so an administrator can confirm the
 * exact model and licence before anything is stored permanently.
 */

export type SearchImage = {
  provider: string;
  url: string; // full-size candidate URL (downloaded server-side on assignment)
  thumb: string; // preview URL shown in the admin UI
  width: number | null;
  height: number | null;
  title: string | null;
  license: string | null;
  licenseUrl: string | null;
  attribution: string | null;
  sourcePage: string | null;
};

export type SearchProviderKey = "openverse" | "wikimedia";

export const PROVIDERS: { key: SearchProviderKey; label: string; note: string }[] = [
  { key: "openverse", label: "Openverse (CC / public domain)", note: "Commercial-use licences only" },
  { key: "wikimedia", label: "Wikimedia Commons", note: "Freely licensed product photography" },
];

/** Licence ranking: attribution-free first, then permissive share-alike. */
const LICENSE_RANK: Record<string, number> = { cc0: 0, pdm: 0, "public-domain": 0, by: 1, "by-sa": 2 };

function rankLicense(license: string | null): number {
  if (!license) return 5;
  return LICENSE_RANK[license.toLowerCase()] ?? 4;
}

/* ───────────── Query building ───────────── */

export type SearchableProduct = {
  name: string;
  brand?: string | null;
  modelNumber?: string | null;
  sku?: string | null;
};

/**
 * Ordered, model-first queries. The exact model number and exact product name are always
 * preferred over generic category words — searching for "graphics card" would return images of
 * the wrong products.
 */
export function buildQueries(p: SearchableProduct): string[] {
  const brand = (p.brand ?? "").trim();
  const model = (p.modelNumber ?? "").trim();
  const name = (p.name ?? "").trim();
  const out: string[] = [];
  const push = (q: string) => {
    const clean = q.replace(/\s+/g, " ").trim();
    if (clean.length >= 3 && !out.some((x) => x.toLowerCase() === clean.toLowerCase())) out.push(clean);
  };
  if (model && model.length >= 4) {
    push(brand ? `${brand} ${model}` : model);
    push(model);
  }
  push(name);
  if (brand && name) push(`${brand} ${name}`);
  return out;
}

/** The query pre-filled in the admin search box. */
export function suggestedQuery(p: SearchableProduct): string {
  return buildQueries(p)[0] ?? p.name;
}

/* ───────────── Providers ───────────── */

const UA = "StravixGearImageBot/1.0 (+https://stravixgear.lk)";

/** Provider-level cooldown so a throttled API is skipped instead of hammered. */
const providerCooldown = new Map<string, number>();
const OPENVERSE_COOLDOWN_MS = 10 * 60 * 1000;

const coolingDown = (provider: string) => (providerCooldown.get(provider) ?? 0) > Date.now();

async function openverseSearch(q: string, limit: number): Promise<SearchImage[]> {
  const params = new URLSearchParams({
    q,
    page_size: String(limit),
    page: "1",
    license_type: "commercial,modification",
    filter_dead: "false",
    mature: "false",
  });
  const headers: Record<string, string> = { "User-Agent": UA, Accept: "application/json" };
  const key = process.env.OPENVERSE_API_KEY?.trim();
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`https://api.openverse.org/v1/images/?${params.toString()}`, {
    headers,
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 401 || res.status === 429) {
    // Anonymous quota exhausted for this IP: back off instead of hammering the API.
    providerCooldown.set("openverse", Date.now() + OPENVERSE_COOLDOWN_MS);
    const detail = await res.text().catch(() => "");
    throw new Error(
      key
        ? `Openverse rejected the API key (HTTP ${res.status})`
        : `Openverse is rate-limiting this server (HTTP ${res.status}). Set OPENVERSE_API_KEY or use Wikimedia Commons.${detail.includes("Expected available") ? "" : ""}`,
    );
  }
  if (!res.ok) throw new Error(`Openverse search failed (HTTP ${res.status})`);
  const j = (await res.json()) as {
    results?: {
      url?: string;
      thumbnail?: string;
      width?: number | null;
      height?: number | null;
      title?: string | null;
      license?: string | null;
      license_url?: string | null;
      creator?: string | null;
      foreign_landing_url?: string | null;
      provider?: string | null;
    }[];
  };
  return (j.results ?? [])
    .filter((r) => !!r.url)
    .map((r) => ({
      provider: "openverse",
      url: r.url!,
      thumb: r.thumbnail || r.url!,
      width: r.width ?? null,
      height: r.height ?? null,
      title: r.title ?? null,
      license: r.license ?? null,
      licenseUrl: r.license_url ?? null,
      attribution: r.creator ? `${r.creator} via Openverse${r.provider ? ` (${r.provider})` : ""}` : `Openverse${r.provider ? ` (${r.provider})` : ""}`,
      sourcePage: r.foreign_landing_url ?? null,
    }));
}

const SKIP_EXT = /\.(svg|gif|tif|tiff|webm|ogv|pdf|djvu)(\?|$)/i;

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

type CommonsPage = {
  title?: string;
  imageinfo?: {
    url?: string;
    thumburl?: string;
    descriptionurl?: string;
    width?: number;
    height?: number;
    size?: number;
    extmetadata?: Record<string, { value?: string }>;
  }[];
};

async function wikimediaSearch(q: string, limit: number): Promise<SearchImage[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrsearch: q,
    gsrnamespace: "6",
    gsrlimit: String(limit),
    prop: "imageinfo",
    iiprop: "url|size|extmetadata",
    iiurlwidth: "1200",
  });
  let pages: CommonsPage[] = [];
  let lastErr = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    // Commons answers "search too busy" intermittently: back off progressively (with jitter).
    if (attempt) await new Promise((r) => setTimeout(r, 800 * attempt + Math.random() * 600));
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      lastErr = `HTTP ${res.status}`;
      if (res.status === 429 || res.status >= 500) continue;
      throw new Error(`Wikimedia Commons search failed (HTTP ${res.status})`);
    }
    const j = (await res.json()) as { error?: { code?: string; info?: string }; query?: { pages?: CommonsPage[] } };
    // Commons answers "search is too busy" with HTTP 200 + an error object: retry those.
    if (j.error) {
      lastErr = `${j.error.code}: ${(j.error.info ?? "").slice(0, 120)}`;
      continue;
    }
    pages = j.query?.pages ?? [];
    lastErr = "";
    break;
  }
  if (lastErr) throw new Error(`Wikimedia Commons search failed (${lastErr})`);

  // Video-frame captures and screenshots are not usable product photography.
  const NOT_PRODUCT = /(\(\d{3,4}p|\b\d{2}\.\d{2}\.\d{2}|screenshot|screen shot|thumbnail|frame\b|video zum|\.(webm|ogv))/i;
  const out: SearchImage[] = [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info?.url || !info.thumburl) continue;
    if (SKIP_EXT.test(info.url) || SKIP_EXT.test(page.title ?? "")) continue;
    if (info.size && info.size > 20 * 1024 * 1024) continue;
    if ((info.width ?? 0) < 400) continue;
    const meta = info.extmetadata ?? {};
    const licenseShort = stripHtml(meta.LicenseShortName?.value ?? meta.License?.value ?? "");
    const artist = stripHtml(meta.Artist?.value ?? "");
    out.push({
      provider: "wikimedia",
      url: info.url,
      thumb: info.thumburl,
      width: info.width ?? null,
      height: info.height ?? null,
      title: (page.title ?? "").replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, ""),
      license: licenseShort || null,
      licenseUrl: `https://creativecommons.org/licenses/${(meta.License?.value ?? "").toLowerCase().replace(/[^a-z0-9.-]/g, "")}/` || null,
      attribution: artist ? `${artist} via Wikimedia Commons` : "Wikimedia Commons",
      sourcePage: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title ?? "")}`,
    });
  }
  // Prefer titles that actually mention the searched model; drop video frames / screenshots.
  const STOP = new Set(["the", "and", "for", "with", "from", "new", "gpu", "cpu", "rgb"]);
  const tokens = q
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
  const score = (s: string) => {
    const t = s.toLowerCase();
    return tokens.filter((k) => t.includes(k)).length;
  };
  return out
    .filter((o) => !NOT_PRODUCT.test(o.title ?? ""))
    .sort((a, b) => score(b.title ?? "") - score(a.title ?? "") || (b.width ?? 0) - (a.width ?? 0));
}

/* ───────────── In-process cache (protects provider rate limits during bulk work) ───────────── */

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 300;
const cache = new Map<string, { at: number; items: SearchImage[] }>();

function cacheGet(key: string): SearchImage[] | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.items;
}

function cacheSet(key: string, items: SearchImage[]) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), items });
}

/* ───────────── Public API ───────────── */

export async function searchImages(
  query: string,
  provider: SearchProviderKey | "auto",
  opts: { limit?: number; useCache?: boolean } = {},
): Promise<{ items: SearchImage[]; notes: string[] }> {
  const q = query.replace(/\s+/g, " ").trim();
  if (q.length < 3) throw new Error("Search query is too short");
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 40);
  const providers: SearchProviderKey[] = provider === "auto" ? ["openverse", "wikimedia"] : [provider];

  const results: SearchImage[] = [];
  const errors: string[] = [];
  const notes: string[] = [];
  let responded = 0; // providers that answered, even with zero results

  const runOnce = async () => {
    for (const p of providers) {
      if (coolingDown(p)) {
        notes.push(`${p} is temporarily rate-limited and was skipped — try again in a few minutes.`);
        continue;
      }
      const key = `${p}|${q}|${limit}`;
      let items: SearchImage[] | null = opts.useCache === false ? null : cacheGet(key);
      if (!items) {
        try {
          items = p === "openverse" ? await openverseSearch(q, limit) : await wikimediaSearch(q, limit);
          cacheSet(key, items);
        } catch (e) {
          errors.push(`${p}: ${(e as Error).message}`);
          continue;
        }
      }
      responded++;
      for (const it of items) if (!results.some((r) => r.url === it.url)) results.push(it);
      if (results.length >= limit) break;
    }
  };

  await runOnce();
  // One gentle retry: catalogue APIs occasionally answer "busy" under load.
  if (!responded && errors.length) {
    await new Promise((r) => setTimeout(r, 1500));
    errors.length = 0;
    await runOnce();
  }

  // Only surface a hard error when every provider failed — an empty-but-healthy response is
  // a legitimate outcome for an exact model number that simply has no licensed photography.
  if (!responded) throw new Error(errors.length ? errors.join(" · ") : "No image provider is available right now");
  if (errors.length) notes.push(errors.join(" · "));

  // Best licences first so the administrator sees the safest options at the top.
  return {
    items: results
      .sort((a, b) => rankLicense(a.license) - rankLicense(b.license) || (b.width ?? 0) - (a.width ?? 0))
      .slice(0, limit),
    notes,
  };
}
