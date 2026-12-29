import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { COMPONENT_TYPES } from "./compat";
import { demoProductImage, isGeneratedProductImage, sampleProductImage, withDemoProductImage } from "./demo-product-images";

export async function q<T = Record<string, unknown>>(query: SQL): Promise<T[]> {
  const r = await db.execute(query);
  return r.rows as T[];
}

export type ProductCard = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  model_number: string | null;
  price: number;
  original_price: number | null;
  condition: string;
  warranty_months: number;
  brand: string | null;
  brand_slug: string | null;
  category: string | null;
  category_slug: string | null;
  stock: number;
  image: string | null;
  rating: number;
  review_count: number;
  is_featured: boolean;
  sold_count: number;
  verification_status: "verified" | "needs_review";
  image_status: "verified" | "needs_review";
  verification_url: string | null;
  image_source_url: string | null;
};

export type Filters = {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  minWarranty?: number;
  condition?: string;
  specs?: { name: string; value: string }[];
  sort?: string;
  page?: number;
  pageSize?: number;
  ids?: string[];
  featured?: boolean;
  onSale?: boolean;
};

const CARD_COLS = sql`
  p.id, p.name, p.slug, p.sku, p.model_number,
  p.selling_price::float as price,
  p.original_price::float as original_price,
  p.condition, p.warranty_months, p.is_featured, p.sold_count,
  p.verification_status, p.image_status, p.verification_url, p.image_source_url,
  b.name as brand, b.slug as brand_slug,
  c.name as category, c.slug as category_slug,
  coalesce(inv.stock, 0)::int as stock,
  img.image_url as image,
  coalesce(rev.rating, 0)::float as rating,
  coalesce(rev.review_count, 0)::int as review_count`;

const FROM_BASE = sql`
  from products p
  left join brands b on b.id = p.brand_id
  left join categories c on c.id = p.category_id
  left join (
    select i.product_id, sum(i.quantity_on_hand - i.quantity_reserved)::int as stock
    from inventory i
    join stores s on s.id = i.store_id and s.status = 'active'
    group by i.product_id
  ) inv on inv.product_id = p.id
  left join (
    select distinct on (product_id) product_id, image_url
    from product_images
    where status = 'approved'
    order by product_id, display_order asc
  ) img on img.product_id = p.id
  left join (
    select product_id, round(avg(rating)::numeric, 1)::float as rating, count(*)::int as review_count
    from product_reviews
    where status = 'published'
    group by product_id
  ) rev on rev.product_id = p.id`;

const FROM_COUNT = sql`
  from products p
  left join brands b on b.id = p.brand_id
  left join categories c on c.id = p.category_id
  left join (
    select i.product_id, sum(i.quantity_on_hand - i.quantity_reserved)::int as stock
    from inventory i
    join stores s on s.id = i.store_id and s.status = 'active'
    group by i.product_id
  ) inv on inv.product_id = p.id`;

function where(f: Filters): SQL {
  const w: SQL[] = [sql`p.deleted_at is null`, sql`p.status = 'published'`];
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    w.push(
      sql`(p.name ilike ${like} or p.sku ilike ${like} or p.model_number ilike ${like} or b.name ilike ${like} or c.name ilike ${like})`,
    );
  }
  if (f.category) {
    w.push(
      sql`p.category_id in (with recursive t as (select id from categories where slug=${f.category} union all select c2.id from categories c2 join t on c2.parent_id=t.id) select id from t)`,
    );
  }
  if (f.brand) {
    const bs = f.brand.split(",").filter(Boolean);
    if (bs.length) w.push(sql`b.slug in (${sql.join(bs.map((x) => sql`${x}`), sql`, `)})`);
  }
  if (f.minPrice != null && !isNaN(f.minPrice)) w.push(sql`p.selling_price >= ${f.minPrice}`);
  if (f.maxPrice != null && !isNaN(f.maxPrice)) w.push(sql`p.selling_price <= ${f.maxPrice}`);
  if (f.inStock) w.push(sql`coalesce(inv.stock, 0) > 0`);
  if (f.minWarranty) w.push(sql`p.warranty_months >= ${f.minWarranty}`);
  if (f.condition) w.push(sql`p.condition = ${f.condition}`);
  for (const s of f.specs ?? []) {
    w.push(
      sql`exists (select 1 from product_specifications ps where ps.product_id = p.id and ps.specification_name = ${s.name} and ps.specification_value = ${s.value})`,
    );
  }
  if (f.featured) w.push(sql`p.is_featured`);
  if (f.onSale) w.push(sql`p.original_price is not null and p.original_price > p.selling_price`);
  if (f.ids?.length) w.push(sql`p.id in (${sql.join(f.ids.map((x) => sql`${x}::uuid`), sql`, `)})`);
  return sql.join(w, sql` and `);
}

export async function listProducts(f: Filters = {}) {
  const pageSize = f.pageSize ?? 12;
  const page = Math.max(1, f.page ?? 1);
  const order =
    f.sort === "price_asc"
      ? sql`p.selling_price asc`
      : f.sort === "price_desc"
        ? sql`p.selling_price desc`
        : f.sort === "popular"
          ? sql`p.sold_count desc`
          : f.sort === "name"
            ? sql`p.name asc`
            : f.sort === "discount"
              ? sql`(coalesce(p.original_price, p.selling_price) - p.selling_price) desc`
              : f.sort === "rating"
                ? sql`coalesce(rev.rating, 0) desc, coalesce(rev.review_count, 0) desc`
                : sql`p.created_at desc`;
  const w = where(f);
  const [items, total] = await Promise.all([
    q<ProductCard>(
      sql`select ${CARD_COLS} ${FROM_BASE} where ${w} order by ${order}, p.name limit ${pageSize} offset ${(page - 1) * pageSize}`,
    ),
    q<{ n: number }>(sql`select count(*)::int as n ${FROM_COUNT} where ${w}`),
  ]);
  return {
    items: items.map(withDemoProductImage),
    total: total[0]?.n ?? 0,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil((total[0]?.n ?? 0) / pageSize)),
  };
}

export async function getProductBySlug(slug: string) {
  const [p] = await q<
    ProductCard & {
      description: string | null;
      warranty_terms: string | null;
      barcode: string | null;
      category_id: string | null;
      status: string;
    }
  >(
    sql`select ${CARD_COLS}, p.description, p.warranty_terms, p.barcode, p.category_id, p.status ${FROM_BASE} where p.slug=${slug} and p.deleted_at is null`,
  );
  if (!p) return null;
  const [images, specs, stores, reviews, related] = await Promise.all([
    q<{ image_url: string; alt_text: string | null }>(
      sql`select image_url, alt_text from product_images where product_id=${p.id}::uuid and status='approved' order by display_order`,
    ),
    getSpecs(p.id),
    q<{ name: string; store_type: string; available: number }>(
      sql`select s.name, s.store_type, (i.quantity_on_hand - i.quantity_reserved)::int as available from inventory i join stores s on s.id=i.store_id where i.product_id=${p.id}::uuid and s.status='active' order by s.name`,
    ),
    q<{ id: string; rating: number; review_text: string; created_at: Date; full_name: string }>(
      sql`select r.id, r.rating, r.review_text, r.created_at, u.full_name from product_reviews r join users u on u.id=r.user_id where r.product_id=${p.id}::uuid and r.status='published' order by r.created_at desc limit 20`,
    ),
    q<ProductCard>(
      sql`select ${CARD_COLS} ${FROM_BASE} where p.deleted_at is null and p.status='published' and p.category_id=${p.category_id}::uuid and p.id<>${p.id}::uuid order by p.sold_count desc limit 4`,
    ),
  ]);
  const sampleImage = sampleProductImage(p.sku);
  const product = withDemoProductImage(p);
  const displayImages =
    sampleImage
      ? [{ image_url: sampleImage, alt_text: `Illustrative ${p.category ?? "hardware"} image; not the exact product model` }]
      : images.length === 0 || images.every((image) => isGeneratedProductImage(image.image_url))
      ? product.image
        ? [{ image_url: product.image, alt_text: `Illustrative ${product.category ?? "hardware"} photo; not the exact product model` }]
        : images
      : images;
  return { product, images: displayImages, specs, stores, reviews, related: related.map(withDemoProductImage) };
}

export const getSpecs = (productId: string) =>
  q<{ name: string; value: string; unit: string | null }>(
    sql`select specification_name as name, specification_value as value, specification_unit as unit from product_specifications where product_id=${productId}::uuid order by specification_name`,
  );

export async function getCategoryTree() {
  const rows = await q<{
    id: string;
    parent_id: string | null;
    name: string;
    slug: string;
    image_url: string | null;
    description: string | null;
    display_order: number;
    product_count: number;
  }>(sql`
    with recursive cat_tree as (
      select id as root_id, id as cat_id from categories
      union all
      select ct.root_id, c2.id from cat_tree ct join categories c2 on c2.parent_id = ct.cat_id
    ),
    cat_counts as (
      select ct.root_id, count(p.id)::int as cnt
      from cat_tree ct
      left join products p on p.category_id = ct.cat_id and p.deleted_at is null and p.status = 'published'
      group by ct.root_id
    )
    select c.id, c.parent_id, c.name, c.slug, c.image_url, c.description, c.display_order, coalesce(cc.cnt, 0)::int as product_count
    from categories c
    left join cat_counts cc on cc.root_id = c.id
    order by c.display_order, c.name
  `);
  return rows.filter((r) => !r.parent_id).map((r) => ({ ...r, children: rows.filter((c) => c.parent_id === r.id) }));
}

const SPEC_FILTER_PRIORITY = [
  "Socket",
  "Memory Type",
  "Form Factor",
  "Chipset",
  "Interface",
  "Type",
  "Capacity",
  "Wattage",
  "Refresh Rate",
  "Panel",
  "Resolution",
  "Connectivity",
  "Form Factor Support",
  "Colour",
];

/** Real specification values for the selected category subtree, used to build catalogue spec filters. */
export async function getCategorySpecFilters(categorySlug: string, limit = 3) {
  const rows = await q<{ name: string; value: string; n: number }>(sql`
    with recursive t as (
      select id from categories where slug = ${categorySlug}
      union all
      select c2.id from categories c2 join t on c2.parent_id = t.id
    )
    select ps.specification_name as name, ps.specification_value as value, count(distinct p.id)::int as n
    from products p
    join product_specifications ps on ps.product_id = p.id
    where p.deleted_at is null and p.status = 'published' and p.category_id in (select id from t)
    group by ps.specification_name, ps.specification_value
    order by ps.specification_name, ps.specification_value
  `);
  const groups = new Map<string, { value: string; count: number }[]>();
  for (const r of rows) {
    const list = groups.get(r.name) ?? [];
    list.push({ value: r.value, count: r.n });
    groups.set(r.name, list);
  }
  const ordered = [
    ...SPEC_FILTER_PRIORITY.filter((name) => groups.has(name)),
    ...[...groups.keys()].filter((name) => !SPEC_FILTER_PRIORITY.includes(name)),
  ];
  return ordered
    .map((name) => ({ name, values: groups.get(name) ?? [] }))
    .filter((g) => g.values.length >= 2 && g.values.length <= 8)
    .slice(0, limit);
}

export const getBrands = () =>
  q<{
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
    description: string | null;
    product_count: number;
  }>(sql`
    select b.id, b.name, b.slug, b.logo_url, b.description, count(p.id)::int as product_count
    from brands b
    left join products p on p.brand_id = b.id and p.deleted_at is null and p.status = 'published'
    group by b.id
    order by b.name
  `);

export async function getBuilderComponents(type: string, search?: string) {
  const def = COMPONENT_TYPES.find((c) => c.key === type);
  if (!def) return [];
  const slugs = [...def.categories];
  const like = search ? `%${search.replace(/[%_]/g, "")}%` : "%";
  const items = await q<ProductCard>(sql`
    select ${CARD_COLS} ${FROM_BASE}
    where p.deleted_at is null and p.status = 'published'
      and p.category_id in (
        with recursive t as (
          select id from categories where slug in (${sql.join(slugs.map((s) => sql`${s}`), sql`, `)})
          union all
          select c2.id from categories c2 join t on c2.parent_id = t.id
        ) select id from t
      )
      and (p.name ilike ${like} or b.name ilike ${like})
    order by p.selling_price asc
    limit 60
  `);
  if (!items.length) return [];
  const specs = await q<{ product_id: string; name: string; value: string }>(
    sql`select product_id, specification_name as name, specification_value as value from product_specifications where product_id in (${sql.join(items.map((i) => sql`${i.id}::uuid`), sql`, `)})`,
  );
  return items.map((i) => ({
    ...i,
    specs: Object.fromEntries(specs.filter((s) => s.product_id === i.id).map((s) => [s.name, s.value])) as Record<string, string>,
  }));
}

export async function getContent(key: string, fallback = "") {
  const r = await q<{ value: string }>(sql`select value from site_content where key=${key}`);
  return r[0]?.value ?? fallback;
}

export async function getContentJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const v = await getContent(key, "");
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
