# Automated Product Image Management System

In-app workflow for finding, verifying, storing and publishing exact-model product images.
Everything runs through the existing Next.js + Drizzle + PostgreSQL stack — there is no
separate service and no rewrite of the application.

---

## Where it lives

| Area | File |
| --- | --- |
| Admin UI (Product Image Manager) | `src/app/admin/images/page.tsx`, `src/components/image-manager.tsx` |
| API endpoints | `src/lib/api-router.ts` → section `ADMIN: product image management` |
| Workflow / business rules | `src/lib/image-manage.ts` |
| Licensed catalogue search | `src/lib/image-search.ts` |
| Permanent storage, validation, link checks | `src/lib/image-store.ts` |
| Schema | `src/db/schema.ts` (`product_images`, `image_candidates`, `image_jobs`) |
| Migration | `drizzle/0003_image_management.sql` |

Open **Admin → Catalogue → Product images** (`/admin/images`). Requires the `products`
section (`products_write` for any change), same guard as the product editor.

---

## Image statuses

`product_images.status` is the single source of truth:

| Status | Meaning | Shown on the storefront? |
| --- | --- | --- |
| `pending_review` | Stored permanently, waiting for an administrator | **No** |
| `approved` | Administrator confirmed it depicts this exact model | **Yes** |
| `rejected` | Confirmed wrong / poor image | No |
| `broken` | Link check failed (with `last_error` + `prev_status`) | No |

Every storefront query filters on `status = 'approved'` (`catalog.ts`, `commerce.ts`,
`api-router.ts`). A product with no approved image renders the existing placeholder plus the
"Photo review" badge — a page never breaks because of an image.

Product-level roll-up (`bucket`, shown as the badge in the manager):

`approved > pending_review > found (candidates waiting) > missing > broken > rejected`

`products.image_status` is kept in step automatically: `verified` when at least one approved
image exists, otherwise `needs_review`.

---

## Storage (permanent, de-duplicated)

- Uploads and downloads are validated by **magic bytes** (never by the declared MIME type),
  capped at 10 MB (upload) / 15 MB (download), and re-encoded with `sharp` when available
  (EXIF auto-orient, long edge capped at 2400 px, metadata stripped).
- Files are named by their **SHA-256**: `public/uploads/products/<sha256>.<ext>`. Identical
  bytes are written once and reused (`product_images (product_id, sha256)` is unique), so the
  same photo can never be stored twice for a product.
- If `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` are set, the
  normalised file is uploaded to Cloudinary with a content-addressed public id instead;
  a Cloudinary outage silently falls back to local storage so an assignment never fails.
- **Search-result URLs are never written to `product_images`.** They live in
  `image_candidates` (expiring after 7 days) until an administrator assigns one, which
  downloads it into permanent storage first. If the download fails, nothing is written.
- Remote fetches are SSRF-guarded (http/https only, no localhost/private ranges, redirect
  re-validation, size and content-type checks).

---

## Searching for an exact model

`GET admin/images/search?q=…&provider=auto|openverse|wikimedia`

- Query building is **model-first**: `"<brand> <model number>"`, `"<model number>"`, then the
  exact product name — never a generic category word.
- Providers are open, licence-clean catalogues only:
  - **Openverse** — filtered to `license_type=commercial,modification`.
  - **Wikimedia Commons** — file namespace search, video frames/screenshots filtered out,
    results ranked by how well the title matches the query.
- Server-side only: any `OPENVERSE_API_KEY` stays in the environment and never reaches the
  browser. Providers are cached for 10 minutes and put on a cooldown when they rate-limit,
  with a single gentle retry for transient "busy" answers.
- Each result carries `license`, `licenseUrl`, `attribution` and `sourcePage` so the
  administrator can confirm the model **and** the licence before approving.
- Failures are reported as a clear message (502 with the provider's reason) instead of an
  empty screen; a healthy-but-empty response is a normal outcome for an exact model number.

---

## Workflow rules

- Nothing is ever auto-published: search and CSV imports insert `pending_review`.
- **Approve / Reject / Set primary / Check link / Delete** per image, with alt-text editing.
- Failing operations never remove or overwrite existing images (verified by test).
- Deleting an image re-packs `display_order`, so the primary image stays at index 0.
- The product editor (`saveExtras`) preserves status, licence and hash metadata for images
  that survive an edit; images uploaded through that form are explicit administrator uploads.

---

## Bulk operations

- **Multi-select → "Search images for selected"** (max 12 per batch): model-first query with
  automatic fallback to the product name, results stored as candidates, one `image_jobs` row
  with per-SKU results.
- **Check links**: HEAD/GET verification of up to 300 images (8 in parallel); broken links are
  marked `broken` (previous status kept in `prev_status`) and restored automatically when the
  link works again.
- **CSV import** — columns `SKU`, `Product name`, `Brand`, `Model`, `Main image URL`,
  `Gallery image URLs` (separate with `|`), `Alt text`. Two phases:
  1. `POST admin/images/import` validates the whole file — product match by SKU → model
     number → exact name, duplicate rows, malformed/oversized URLs — and returns a preview
     with per-row errors and warnings. **Nothing is saved yet.**
  2. `POST admin/images/import-commit` imports only the selected rows of that preview
     (30-minute token, expired tokens return 410) and records successes/failures per line.
- Every batch writes an `image_jobs` row (`kind`, `total`, `succeeded`, `failed`, details)
  shown at the bottom of the manager.

---

## Endpoints

All under `/api/v1/`, all behind `requireSection("products")` (writes: `products_write`),
with per-IP rate limits:

```
GET  admin/images/stats            totals per bucket + pending images + live candidates
GET  admin/images/list             paginated products, filter by bucket, search by name/SKU/model/brand
GET  admin/images/detail/:id       product + all images (all statuses) + saved candidates + suggested queries
GET  admin/images/search           licensed catalogue search (auto/openverse/wikimedia)
POST admin/images/assign           download → store → insert as pending (or approve)
POST admin/images/upload           multipart upload (magic-byte validated), optional attach
POST admin/images/image-action     approve | reject | delete | primary | check
POST admin/images/verify           broken-link sweep (optional product subset)
POST admin/images/bulk-search      candidate search for up to 12 products
GET  admin/images/candidates       saved (temporary) search results
POST admin/images/candidate-action assign or dismiss a saved candidate
POST admin/images/import           CSV preview + full validation
POST admin/images/import-commit    CSV commit for selected rows
GET  admin/images/jobs             recent batch operations
```

---

## Known limitations

- Open catalogue coverage for **exact model numbers** is thin (Openverse is largely
  Flickr-indexed; Commons has few retail-style shots). The manager therefore lets you edit
  the query, shows the saved candidates, and always offers **upload your own** and **CSV
  import** — the reliable paths for exact-model photography.
- Provider rate limits are per IP: set `OPENVERSE_API_KEY` in `.env` for a dedicated quota.
- Images already in the catalogue (the generated SVG set under `public/images/products/`)
  were migrated to `approved` by the migration so nothing on the storefront disappeared.
