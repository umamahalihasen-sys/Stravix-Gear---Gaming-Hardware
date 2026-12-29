/**
 * Product image management: verification workflow, assignment, broken-link sweeps,
 * bulk candidate search, CSV import and job logging.
 *
 * Rules enforced here:
 *  - only rows with status = 'approved' are visible to storefront queries;
 *  - images found via search are inserted as 'pending_review' and become permanent only after
 *    they are downloaded into image-store (never a temporary search URL);
 *  - a failing assignment never deletes or overwrites existing images;
 *  - duplicates (same product + same bytes) are rejected by the unique index.
 */
import { eq, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db } from "@/db";
import * as S from "@/db/schema";
import { HttpError } from "@/lib/auth";
import { q } from "@/lib/catalog";
import { storeFromUrl, verifyImageUrl } from "@/lib/image-store";
import { buildQueries, searchImages, type SearchImage, type SearchProviderKey } from "@/lib/image-search";

/* ───────────── Product-level image status ───────────── */

/**
 * One bucket per product, highest priority first:
 * approved > pending_review > found (candidates waiting) > missing > broken > rejected.
 */
export const PRODUCT_BUCKET_SQL = sql`case
  when coalesce(a.approved, 0) > 0 then 'approved'
  when coalesce(a.pending, 0) > 0 then 'pending_review'
  when coalesce(a.total, 0) = 0 then (case when coalesce(cand.n, 0) > 0 then 'found' else 'missing' end)
  when coalesce(a.broken, 0) > 0 then 'broken'
  else 'rejected'
end`;

const IMAGE_AGG_SQL = sql`left join lateral (
  select count(*)::int as total,
         count(*) filter (where status = 'approved')::int as approved,
         count(*) filter (where status = 'pending_review')::int as pending,
         count(*) filter (where status = 'broken')::int as broken,
         count(*) filter (where status = 'rejected')::int as rejected
  from product_images pi where pi.product_id = p.id
) a on true
left join lateral (
  select count(*)::int as n from image_candidates ic
  where ic.product_id = p.id and ic.state = 'new' and ic.expires_at > now()
) cand on true`;

export type ProductBucket = "approved" | "pending_review" | "found" | "missing" | "broken" | "rejected";

export async function imageStats() {
  const [row] = await q<{
    total: number;
    approved: number;
    pending: number;
    missing: number;
    broken: number;
    rejected: number;
    found: number;
    pending_images: number;
    candidates: number;
  }>(sql`
    select
      count(*)::int as total,
      count(*) filter (where bucket = 'approved')::int as approved,
      count(*) filter (where bucket = 'pending_review')::int as pending,
      count(*) filter (where bucket = 'missing')::int as missing,
      count(*) filter (where bucket = 'broken')::int as broken,
      count(*) filter (where bucket = 'rejected')::int as rejected,
      count(*) filter (where bucket = 'found')::int as found,
      (select count(*)::int from product_images where status = 'pending_review') as pending_images,
      (select count(*)::int from image_candidates where state = 'new' and expires_at > now()) as candidates
    from (
      select ${PRODUCT_BUCKET_SQL} as bucket
      from products p
      ${IMAGE_AGG_SQL}
      where p.deleted_at is null
    ) t
  `);
  return row ?? { total: 0, approved: 0, pending: 0, missing: 0, broken: 0, rejected: 0, found: 0, pending_images: 0, candidates: 0 };
}

export type ProductImageRow = {
  id: string;
  sku: string;
  name: string;
  model_number: string | null;
  product_status: string;
  brand: string | null;
  category: string | null;
  bucket: ProductBucket;
  image_count: number;
  approved_count: number;
  pending_count: number;
  primary_image: string | null;
};

export async function listProductsForImages(opts: { status?: string; search?: string; page?: number }) {
  const page = Math.max(1, opts.page ?? 1);
  const term = (opts.search ?? "").trim();
  const like = `%${term.replace(/[%_]/g, "")}%`;
  const statusWanted = opts.status && opts.status !== "all" ? opts.status : null;
  const filters: ReturnType<typeof sql>[] = [];
  if (statusWanted) filters.push(sql`bucket = ${statusWanted}`);
  if (term) filters.push(sql`(p.name ilike ${like} or p.sku ilike ${like} or coalesce(p.model_number, '') ilike ${like} or coalesce(p.brand, '') ilike ${like})`);
  const where = filters.length ? sql`where ${sql.join(filters, sql` and `)}` : sql``;

  const base = sql`
    from (
      select p.id, p.sku, p.name, p.model_number, p.status as product_status,
             b.name as brand, c.name as category,
             ${PRODUCT_BUCKET_SQL} as bucket,
             coalesce(a.total, 0) as image_count,
             coalesce(a.approved, 0) as approved_count,
             coalesce(a.pending, 0) as pending_count,
             (select image_url from product_images pi where pi.product_id = p.id and pi.status = 'approved' order by pi.display_order limit 1) as primary_image
      from products p
      left join brands b on b.id = p.brand_id
      left join categories c on c.id = p.category_id
      ${IMAGE_AGG_SQL}
      where p.deleted_at is null
    ) p
    ${where}
  `;
  const [rows, [{ n }]] = await Promise.all([
    q<ProductImageRow>(sql`select * ${base} order by case bucket
        when 'pending_review' then 0 when 'broken' then 1 when 'found' then 2
        when 'missing' then 3 when 'rejected' then 4 else 5 end, p.name
      limit 25 offset ${(page - 1) * 25}`),
    q<{ n: number }>(sql`select count(*)::int as n ${base}`),
  ]);
  return { rows, total: n, pages: Math.max(1, Math.ceil(n / 25)) };
}

/* ───────────── Single product detail ───────────── */

export type ImageRecord = {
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
  checked_at: Date | null;
  created_at: Date;
};

export type CandidateRecord = {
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
  expires_at: Date;
};

export async function getProductImages(productId: string) {
  const [p] = await q<{
    id: string;
    sku: string;
    name: string;
    model_number: string | null;
    status: string;
    image_status: string;
    brand: string | null;
    category: string | null;
    bucket: ProductBucket;
  }>(sql`
    select p.id, p.sku, p.name, p.model_number, p.status, p.image_status,
           b.name as brand, c.name as category, ${PRODUCT_BUCKET_SQL} as bucket
    from products p
    left join brands b on b.id = p.brand_id
    left join categories c on c.id = p.category_id
    ${IMAGE_AGG_SQL}
    where p.id = ${productId}::uuid and p.deleted_at is null
  `);
  if (!p) throw new HttpError(404, "Product not found");
  const [images, candidates] = await Promise.all([
    q<ImageRecord>(sql`
      select id, image_url, alt_text, display_order, status, source, provider, source_url,
             width, height, license, license_url, attribution, last_error, checked_at, created_at
      from product_images where product_id = ${productId}::uuid order by display_order, created_at
    `),
    q<CandidateRecord>(sql`
      select id, url, thumb_url, title, provider, query, width, height, license, license_url,
             attribution, source_page, expires_at
      from image_candidates
      where product_id = ${productId}::uuid and state = 'new' and expires_at > now()
      order by created_at desc limit 40
    `),
  ]);
  return { product: p, images, candidates, queries: buildQueries({ name: p.name, brand: p.brand, modelNumber: p.model_number, sku: p.sku }) };
}

/* ───────────── Status sync ───────────── */

/** Keep the legacy products.image_status flag in step with approved images. */
export async function syncProductImageStatus(productId: string) {
  await db.execute(sql`
    update products set
      image_status = case when exists (
        select 1 from product_images where product_id = ${productId}::uuid and status = 'approved'
      ) then 'verified' else 'needs_review' end,
      image_source_url = coalesce((
        select coalesce(nullif(pi.source_url, ''), pi.image_url)
        from product_images pi
        where pi.product_id = ${productId}::uuid and pi.status = 'approved'
        order by pi.display_order limit 1
      ), image_source_url),
      updated_at = now()
    where id = ${productId}::uuid
  `);
}

/* ───────────── Assignment ───────────── */

export type AssignInput = {
  productId: string;
  url: string;
  /** Secondary URL tried when the primary download fails (e.g. a provider's own thumb proxy). */
  fallbackUrl?: string | null;
  alt?: string | null;
  role?: "primary" | "gallery";
  approve?: boolean;
  provider?: string | null;
  license?: string | null;
  licenseUrl?: string | null;
  attribution?: string | null;
  sourcePage?: string | null;
  source?: "search" | "import" | "upload" | "manual" | "ai_generated";
  sourceUrl?: string | null;
  /** Raw bytes of an image that already exists locally (skips the remote download). */
  buffer?: Buffer;
};

export async function assignImage(input: AssignInput): Promise<{ id: string; dedup: boolean; status: string }> {
  const [product] = await q<{ id: string; name: string }>(
    sql`select id, name from products where id = ${input.productId}::uuid and deleted_at is null`,
  );
  if (!product) throw new HttpError(404, "Product not found");

  // Download into permanent storage first: if this fails, nothing in the DB changes.
  let stored;
  try {
    stored = await storeFromUrl(input.url);
  } catch (primaryError) {
    if (input.fallbackUrl && input.fallbackUrl !== input.url) {
      try {
        stored = await storeFromUrl(input.fallbackUrl);
      } catch {
        throw primaryError; // report the original, more informative failure
      }
    } else {
      throw primaryError;
    }
  }

  const existing = stored.sha256
    ? await q<{ id: string; status: string }>(sql`
        select id, status from product_images
        where product_id = ${input.productId}::uuid and (sha256 = ${stored.sha256} or image_url = ${stored.url})
        limit 1
      `)
    : await q<{ id: string; status: string }>(sql`
        select id, status from product_images
        where product_id = ${input.productId}::uuid and image_url = ${stored.url} limit 1
      `);

  const status = input.approve ? "approved" : "pending_review";
  if (existing.length) {
    const row = existing[0];
    if (input.approve && row.status !== "approved") {
      await db.update(S.productImages).set({ status: "approved", prevStatus: null, lastError: null, updatedAt: new Date() }).where(eq(S.productImages.id, row.id));
      if (input.role === "primary") await makePrimary(row.id, input.productId);
      await syncProductImageStatus(input.productId);
    } else if (input.role === "primary") {
      await makePrimary(row.id, input.productId);
    }
    return { id: row.id, dedup: true, status: input.approve ? "approved" : row.status };
  }

  if (input.role === "primary") {
    await db.execute(sql`update product_images set display_order = display_order + 1, updated_at = now() where product_id = ${input.productId}::uuid`);
  }
  const nextOrder =
    input.role === "primary"
      ? 0
      : ((
          await q<{ n: number }>(sql`select coalesce(max(display_order), -1) + 1 as n from product_images where product_id = ${input.productId}::uuid`)
        )[0]?.n ?? 0);

  let inserted: { id: string }[];
  try {
    inserted = await db
      .insert(S.productImages)
      .values({
        productId: input.productId,
        imageUrl: stored.url,
        altText: (input.alt ?? "").trim() || product.name,
        displayOrder: nextOrder,
        status,
        source: input.source ?? (input.provider ? "search" : "manual"),
        provider: input.provider ?? null,
        sourceUrl: input.sourceUrl ?? input.sourcePage ?? null,
        sha256: stored.sha256,
        width: stored.width,
        height: stored.height,
        bytes: stored.bytes,
        license: input.license ?? null,
        licenseUrl: input.licenseUrl ?? null,
        attribution: input.attribution ?? null,
        updatedAt: new Date(),
      })
      .returning({ id: S.productImages.id });
  } catch (e) {
    // Unique violation = the same bytes were inserted concurrently: treat as a duplicate.
    if ((e as { code?: string }).code === "23505") {
      const [dup] = await q<{ id: string; status: string }>(sql`
        select id, status from product_images
        where product_id = ${input.productId}::uuid and (sha256 = ${stored.sha256} or image_url = ${stored.url}) limit 1
      `);
      if (dup) return { id: dup.id, dedup: true, status: dup.status };
    }
    throw e;
  }
  if (status === "approved") await syncProductImageStatus(input.productId);
  return { id: inserted[0].id, dedup: false, status };
}

async function makePrimary(imageId: string, productId: string) {
  await db.execute(sql`update product_images set display_order = display_order + 1, updated_at = now() where product_id = ${productId}::uuid and id <> ${imageId}::uuid`);
  await db.update(S.productImages).set({ displayOrder: 0, updatedAt: new Date() }).where(eq(S.productImages.id, imageId));
}

export type ImageAction = "approve" | "reject" | "delete" | "primary" | "check";

export async function imageAction(imageId: string, action: ImageAction, altText?: string | null) {
  const [row] = await q<{ id: string; product_id: string; image_url: string; status: string }>(
    sql`select id, product_id, image_url, status from product_images where id = ${imageId}::uuid`,
  );
  if (!row) throw new HttpError(404, "Image not found");

  if (action === "delete") {
    await db.delete(S.productImages).where(eq(S.productImages.id, imageId));
    // Re-pack display_order so the remaining primary stays at 0.
    await db.execute(sql`
      update product_images pi set display_order = t.rn - 1, updated_at = now()
      from (
        select id, row_number() over (order by display_order, created_at) as rn
        from product_images where product_id = ${row.product_id}::uuid
      ) t
      where pi.id = t.id
    `);
    await syncProductImageStatus(row.product_id);
    return { ok: true, status: "deleted" };
  }
  if (action === "approve") {
    await db
      .update(S.productImages)
      .set({ status: "approved", prevStatus: null, lastError: null, ...(altText != null ? { altText } : {}), updatedAt: new Date() })
      .where(eq(S.productImages.id, imageId));
    await syncProductImageStatus(row.product_id);
    return { ok: true, status: "approved" };
  }
  if (action === "reject") {
    await db
      .update(S.productImages)
      .set({ status: "rejected", ...(altText != null ? { altText } : {}), updatedAt: new Date() })
      .where(eq(S.productImages.id, imageId));
    await syncProductImageStatus(row.product_id);
    return { ok: true, status: "rejected" };
  }
  if (action === "primary") {
    if (row.status !== "approved") throw new HttpError(400, "Only an approved image can be the primary image");
    await makePrimary(imageId, row.product_id);
    await syncProductImageStatus(row.product_id);
    return { ok: true, status: "approved" };
  }
  // check
  const res = await verifyImageUrl(row.image_url);
  if (!res.ok) {
    await db
      .update(S.productImages)
      .set({
        status: "broken",
        prevStatus: row.status === "broken" ? null : row.status,
        lastError: res.error ?? "Unreachable",
        checkedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(S.productImages.id, imageId));
    await syncProductImageStatus(row.product_id);
    return { ok: false, status: "broken", error: res.error ?? "Unreachable" };
  }
  const restore = row.status === "broken";
  await db
    .update(S.productImages)
    .set({
      ...(restore ? { status: sql`coalesce(prev_status, 'pending_review')`, prevStatus: null } : {}),
      lastError: null,
      checkedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(S.productImages.id, imageId));
  if (restore) await syncProductImageStatus(row.product_id);
  return { ok: true, status: restore ? "restored" : row.status };
}

/* ───────────── Broken-link sweep ───────────── */

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

export async function verifyImages(productIds: string[] | undefined, userId: string | undefined) {
  const rows = await q<{ id: string; product_id: string; image_url: string; status: string }>(sql`
    select id, product_id, image_url, status from product_images
    ${productIds?.length ? sql`where product_id in (${sql.join(productIds.map((id) => sql`${id}::uuid`), sql`, `)})` : sql``}
    order by checked_at asc nulls first, created_at desc
    limit 300
  `);
  let ok = 0;
  let broken = 0;
  const brokenDetails: { url: string; error: string }[] = [];
  const touchedProducts = new Set<string>();

  await pool(rows, 8, async (row) => {
    const res = await verifyImageUrl(row.image_url);
    if (!res.ok) {
      broken++;
      if (brokenDetails.length < 60) brokenDetails.push({ url: row.image_url, error: res.error ?? "Unreachable" });
      await db
        .update(S.productImages)
        .set({
          status: "broken",
          prevStatus: row.status === "broken" ? null : row.status,
          lastError: res.error ?? "Unreachable",
          checkedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(S.productImages.id, row.id));
      if (row.status === "approved") touchedProducts.add(row.product_id);
    } else {
      ok++;
      if (row.status === "broken") {
        await db
          .update(S.productImages)
          .set({ status: sql`coalesce(prev_status, 'pending_review')`, prevStatus: null, lastError: null, checkedAt: new Date(), updatedAt: new Date() })
          .where(eq(S.productImages.id, row.id));
        touchedProducts.add(row.product_id);
      } else {
        await db.update(S.productImages).set({ lastError: null, checkedAt: new Date(), updatedAt: new Date() }).where(eq(S.productImages.id, row.id));
      }
    }
  });
  for (const pid of touchedProducts) await syncProductImageStatus(pid);

  const [job] = await db
    .insert(S.imageJobs)
    .values({
      kind: "verify",
      status: "done",
      total: rows.length,
      succeeded: ok,
      failed: broken,
      createdBy: userId ?? null,
      details: { broken: brokenDetails, checkedProducts: [...touchedProducts].slice(0, 60) },
      finishedAt: new Date(),
    })
    .returning({ id: S.imageJobs.id });
  return { jobId: job.id, total: rows.length, ok, broken, brokenDetails };
}

/* ───────────── Bulk candidate search ───────────── */

export async function bulkSearch(productIds: string[], userId: string | undefined) {
  const ids = productIds.slice(0, 12);
  if (!ids.length) throw new HttpError(400, "Select at least one product");
  const products = await q<{ id: string; sku: string; name: string; brand: string | null; model_number: string | null }>(sql`
    select p.id, p.sku, p.name, b.name as brand, p.model_number
    from products p left join brands b on b.id = p.brand_id
    where p.deleted_at is null and p.id in (${sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `)})
  `);
  const details: { sku: string; query: string; found: number; error?: string }[] = [];
  let succeeded = 0;
  let failed = 0;

  for (const p of products) {
    const queries = buildQueries({ name: p.name, brand: p.brand, modelNumber: p.model_number, sku: p.sku });
    if (!queries.length) queries.push(p.name);
    // Model-number first, then progressively broader queries: exact models are often absent
    // from open catalogues, so a generic-but-correct product-name query is still useful.
    let usedQuery = queries[0];
    let results: SearchImage[] = [];
    let note = "";
    for (const candidate of queries.slice(0, 3)) {
      usedQuery = candidate;
      try {
        const { items, notes } = await searchImages(candidate, "auto", { limit: 12 });
        note = notes.join(" · ");
        if (items.length) {
          results = items;
          break;
        }
        note = note || "No licensed images found for this query";
      } catch (e) {
        note = (e as Error).message;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    try {
      const query = usedQuery;
      let inserted = 0;
      for (const r of results) {
        const res = await db
          .insert(S.imageCandidates)
          .values({
            productId: p.id,
            provider: r.provider,
            query,
            url: r.url,
            thumbUrl: r.thumb,
            width: r.width,
            height: r.height,
            title: r.title ? r.title.slice(0, 500) : null,
            license: r.license,
            licenseUrl: r.licenseUrl,
            attribution: r.attribution,
            sourcePage: r.sourcePage,
          })
          .onConflictDoNothing();
        if (res.rowCount) inserted++;
      }
      if (inserted > 0 || results.length) succeeded++;
      else failed++;
      details.push({ sku: p.sku, query, found: inserted, ...(results.length ? {} : { error: note || "No licensed images found" }) });
    } catch (e) {
      failed++;
      details.push({ sku: p.sku, query: usedQuery, found: 0, error: (e as Error).message.slice(0, 200) });
    }
    await new Promise((r) => setTimeout(r, 350)); // stay well inside provider rate limits
  }

  const [job] = await db
    .insert(S.imageJobs)
    .values({
      kind: "bulk_search",
      status: "done",
      total: products.length,
      succeeded,
      failed,
      createdBy: userId ?? null,
      details: { items: details },
      finishedAt: new Date(),
    })
    .returning({ id: S.imageJobs.id });
  return { jobId: job.id, total: products.length, succeeded, failed, details };
}

export async function candidateAction(candidateId: string, action: "assign" | "dismiss", opts: { role?: "primary" | "gallery"; approve?: boolean } = {}) {
  const [cand] = await q<{ id: string; product_id: string; url: string; thumb_url: string | null; provider: string; license: string | null; license_url: string | null; attribution: string | null; source_page: string | null }>(
    sql`select id, product_id, url, thumb_url, provider, license, license_url, attribution, source_page from image_candidates where id = ${candidateId}::uuid`,
  );
  if (!cand) throw new HttpError(404, "Candidate not found");
  if (action === "dismiss") {
    await db.update(S.imageCandidates).set({ state: "dismissed" }).where(eq(S.imageCandidates.id, candidateId));
    return { ok: true };
  }
  const assigned = await assignImage({
    productId: cand.product_id,
    url: cand.url,
    fallbackUrl: cand.thumb_url,
    role: opts.role ?? "gallery",
    approve: opts.approve ?? false,
    provider: cand.provider,
    license: cand.license,
    licenseUrl: cand.license_url,
    attribution: cand.attribution,
    sourcePage: cand.source_page,
    source: "search",
    sourceUrl: cand.source_page,
  });
  await db.update(S.imageCandidates).set({ state: "assigned" }).where(eq(S.imageCandidates.id, candidateId));
  return assigned;
}

/* ───────────── CSV import ───────────── */

export type ImportRow = {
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

type Preview = { rows: ImportRow[]; at: number };
const previews = new Map<string, Preview>();
const PREVIEW_TTL_MS = 30 * 60 * 1000;

/** Minimal RFC-4180 CSV parser (quotes, embedded commas/newlines, CRLF, BOM). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\r") {
      // handled by \n
    } else field += ch;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length));
}

const HEADER_ALIASES: Record<string, keyof Omit<ImportRow, "line" | "productId" | "productName" | "errors" | "warnings">> = {
  sku: "sku",
  "product name": "name",
  name: "name",
  brand: "brand",
  "model number": "model",
  model: "model",
  "model_number": "model",
  "main image url": "main",
  main_image: "main",
  "main image": "main",
  image: "main",
  "image url": "main",
  "gallery image urls": "gallery",
  gallery: "gallery",
  "gallery urls": "gallery",
  "alt text": "alt",
  alt: "alt",
};

const validUrl = (u: string) => {
  if (u.startsWith("/")) return u.length < 500;
  try {
    const parsed = new URL(u);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export async function previewImport(csvText: string): Promise<{ token: string; rows: ImportRow[]; skipped: number }> {
  const parsed = parseCsv(csvText);
  if (parsed.length < 2) throw new HttpError(400, "CSV needs a header row and at least one data row");
  const header = parsed[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, " "));
  const cols = header.map((h) => HEADER_ALIASES[h] ?? null);
  if (!cols.includes("main") && !cols.includes("gallery")) throw new HttpError(400, "CSV must include a 'Main image URL' or 'Gallery image URLs' column");
  if (!cols.includes("sku") && !cols.includes("name") && !cols.includes("model")) throw new HttpError(400, "CSV must include a SKU, product name or model number column");
  const data = parsed.slice(1);
  if (data.length > 500) throw new HttpError(400, "CSV imports are limited to 500 rows at a time");

  // Resolve every product first (SKU → model number → exact name), then validate URLs.
  const skus = data.map((r) => (r[cols.indexOf("sku")] ?? "").trim()).filter(Boolean);
  const models = data.map((r) => (r[cols.indexOf("model")] ?? "").trim()).filter(Boolean);
  const names = data.map((r) => (r[cols.indexOf("name")] ?? "").trim()).filter(Boolean);
  const lookup = async (list: string[], col: "sku" | "model_number" | "name") => {
    if (!list.length) return new Map<string, { id: string; name: string }>();
    const rows = await q<{ id: string; name: string; sku: string; model_number: string | null }>(
      sql`select id, name, sku, model_number from products
          where deleted_at is null and lower(${sql.raw(col)}) in (${sql.join([...new Set(list)].map((v) => sql`lower(${v})`), sql`, `)})`,
    );
    return new Map(rows.map((r) => [((col === "sku" ? r.sku : col === "model_number" ? r.model_number : r.name) ?? "").toLowerCase(), { id: r.id, name: r.name }]));
  };
  const bySku = await lookup(skus, "sku");
  const byModel = await lookup(models, "model_number");
  const byName = await lookup(names, "name");

  const rows: ImportRow[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < data.length; i++) {
    const r = data[i];
    const get = (key: keyof Omit<ImportRow, "line" | "productId" | "productName" | "errors" | "warnings">) => {
      const idx = cols.indexOf(key);
      return idx >= 0 ? (r[idx] ?? "").trim() : "";
    };
    const sku = get("sku");
    const name = get("name");
    const model = get("model");
    const main = get("main");
    const galleryRaw = get("gallery");
    const gallery = galleryRaw
      .split(/[|;\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const row: ImportRow = {
      line: i + 2,
      sku,
      name,
      brand: get("brand"),
      model,
      main,
      gallery,
      alt: get("alt"),
      productId: null,
      productName: null,
      errors: [],
      warnings: [],
    };

    const hit = (sku && bySku.get(sku.toLowerCase())) || (model && byModel.get(model.toLowerCase())) || (name && byName.get(name.toLowerCase()));
    if (!hit) row.errors.push(sku ? `No product with SKU "${sku}"` : name ? `No product named "${name}"` : `No product with model "${model}"`);
    else {
      row.productId = hit.id;
      row.productName = hit.name;
      const key = hit.id;
      if (seen.has(key)) row.errors.push("Duplicate product row in this file");
      seen.add(key);
    }

    const urls = [...(main ? [main] : []), ...gallery];
    if (!urls.length) row.errors.push("No image URL provided");
    for (const u of urls) if (!validUrl(u)) row.errors.push(`Invalid image URL: ${u.slice(0, 80)}`);
    if (urls.length > 11) row.warnings.push("More than 11 images: only the first 10 gallery images will be imported");
    if (!main && gallery.length) row.warnings.push("No main image URL: the first gallery image will be used as primary");
    rows.push(row);
  }

  for (const [k, v] of previews) if (Date.now() - v.at > PREVIEW_TTL_MS) previews.delete(k);
  const token = randomBytes(12).toString("hex");
  previews.set(token, { rows, at: Date.now() });
  if (previews.size > 20) {
    const oldest = previews.keys().next().value;
    if (oldest) previews.delete(oldest);
  }
  return { token, rows, skipped: 0 };
}

export async function commitImport(opts: { token: string; lines: number[]; approve: boolean; userId: string | undefined }) {
  const preview = previews.get(opts.token);
  if (!preview || Date.now() - preview.at > PREVIEW_TTL_MS) throw new HttpError(410, "This preview has expired — run the preview again");
  const selected = preview.rows.filter((r) => opts.lines.includes(r.line));
  if (!selected.length) throw new HttpError(400, "Select at least one row to import");

  const results: { line: number; sku: string; status: "ok" | "failed"; message: string }[] = [];
  let succeeded = 0;
  let failed = 0;

  for (const row of selected) {
    if (row.errors.length || !row.productId) {
      failed++;
      results.push({ line: row.line, sku: row.sku || row.name, status: "failed", message: row.errors.join("; ") || "Row failed validation" });
      continue;
    }
    const urls = [row.main || row.gallery[0], ...row.gallery.filter((u) => u !== (row.main || row.gallery[0]))].filter(Boolean).slice(0, 11);
    const problems: string[] = [];
    let added = 0;
    for (let i = 0; i < urls.length; i++) {
      try {
        await assignImage({
          productId: row.productId,
          url: urls[i],
          role: i === 0 ? "primary" : "gallery",
          approve: opts.approve,
          source: "import",
          provider: "csv",
          sourceUrl: null,
          alt: row.alt || row.productName || null,
        });
        added++;
      } catch (e) {
        problems.push(`${urls[i].slice(0, 70)} → ${(e as Error).message.slice(0, 120)}`);
      }
    }
    if (problems.length) {
      failed++;
      results.push({
        line: row.line,
        sku: row.sku || row.name,
        status: "failed",
        message: `${added} of ${urls.length} images stored; ${problems.join(" | ")}`,
      });
    } else {
      succeeded++;
      results.push({ line: row.line, sku: row.sku || row.name, status: "ok", message: `${added} image${added === 1 ? "" : "s"} ${opts.approve ? "approved" : "saved for review"}` });
    }
  }

  const [job] = await db
    .insert(S.imageJobs)
    .values({
      kind: "csv_import",
      status: failed === 0 ? "done" : succeeded > 0 ? "done" : "failed",
      total: selected.length,
      succeeded,
      failed,
      createdBy: opts.userId ?? null,
      details: { approve: opts.approve, rows: results },
      finishedAt: new Date(),
    })
    .returning({ id: S.imageJobs.id });
  previews.delete(opts.token);
  return { jobId: job.id, total: selected.length, succeeded, failed, results };
}

/* ───────────── Jobs ───────────── */

export async function listJobs() {
  return q<{
    id: string;
    kind: string;
    status: string;
    total: number;
    succeeded: number;
    failed: number;
    details: unknown;
    created_at: Date;
    finished_at: Date | null;
  }>(sql`select id, kind, status, total, succeeded, failed, details, created_at, finished_at
         from image_jobs order by created_at desc limit 20`);
}

export type { SearchImage, SearchProviderKey };
