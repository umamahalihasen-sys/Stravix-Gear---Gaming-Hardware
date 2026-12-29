import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { and, eq, desc, asc, sql, inArray, isNull } from "drizzle-orm";
import { createHash, randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { db } from "@/db";
import * as S from "@/db/schema";
import {
  HttpError,
  getSession,
  requireUser,
  requireSection,
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  getUserRoles,
  passwordSchema,
} from "@/lib/auth";
import { slugify, toCsv, ORDER_STATUSES, WARRANTY_STATUSES, ROLE_NAMES } from "@/lib/utils";
import { code } from "@/lib/ids";
import { listProducts, getProductBySlug, getCategoryTree, getBrands, getBuilderComponents, q, getSpecs } from "@/lib/catalog";
import {
  getCartId,
  getCartView,
  mergeGuestCart,
  placeOrder,
  setOrderStatus,
  markPaymentPaid,
  adjustStock,
  transferStock,
  getOrderDetail,
  evaluateCoupon,
} from "@/lib/commerce";
import { initializePayment, processWebhook, sandboxPay } from "@/lib/payments";
import {
  createQuotation,
  updateQuotation,
  convertQuotation,
  createClaim,
  createPosSale,
  returnPosSale,
  logAction,
  readSignedFile,
} from "@/lib/services";
import { runChecks, COMPONENT_TYPES } from "@/lib/compat";
import { runReport } from "@/lib/reports";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/mailer";
import {
  imageStats,
  listProductsForImages,
  getProductImages,
  assignImage,
  imageAction,
  verifyImages,
  bulkSearch,
  candidateAction,
  previewImport,
  commitImport,
  listJobs,
} from "@/lib/image-manage";
import { searchImages, suggestedQuery } from "@/lib/image-search";
import { storeBuffer, MAX_UPLOAD_BYTES } from "@/lib/image-store";

type Ctx = { req: NextRequest; p: Record<string, string>; body: unknown; url: URL; ip: string; form?: FormData };
type Handler = (c: Ctx) => Promise<unknown>;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const routes: { m: string; parts: string[]; h: Handler }[] = [];
const on = (m: string, pattern: string, h: Handler) => routes.push({ m, parts: pattern.split("/").filter(Boolean), h });

const uuid = z.string().uuid();
const email = z.string().trim().toLowerCase().email().max(255);
const phone = z.string().trim().min(7).max(20).regex(/^[+\d\s()-]+$/, "Invalid phone number");
const password = passwordSchema;
const money = z.coerce.number().min(0).max(100000000);
const sess = async () => await getSession();

async function enforceLimit(key: string, max: number, windowMs: number, message: string) {
  const ok = await checkRateLimit(key, max, windowMs);
  if (!ok) throw new HttpError(429, message);
}

/* ───────────── AUTH ───────────── */
on("POST", "auth/register", async ({ body, ip }) => {
  await enforceLimit(`reg:${ip}`, 10, 3600_000, "Too many attempts. Try again later.");
  const d = z.object({ fullName: z.string().trim().min(2).max(160), email, phone: phone.optional(), password }).parse(body);
  const [exists] = await db.select({ id: S.users.id }).from(S.users).where(eq(S.users.email, d.email));
  if (exists) throw new HttpError(409, "An account with this email already exists");

  const token = randomBytes(24).toString("hex");
  const passwordHash = await hashPassword(d.password);
  const u = await db.transaction(async (tx) => {
    const [role] = await tx.select().from(S.roles).where(eq(S.roles.name, "customer"));
    if (!role) {
      throw new HttpError(
        503,
        "Customer registration is temporarily unavailable because the customer role is not initialized.",
      );
    }

    const [created] = await tx
      .insert(S.users)
      .values({ fullName: d.fullName, email: d.email, phone: d.phone, passwordHash })
      .returning();
    await tx.insert(S.userRoles).values({ userId: created.id, roleId: role.id });
    await tx.insert(S.authTokens).values({
      userId: created.id,
      type: "verify",
      tokenHash: createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 86400_000 * 3),
    });
    return created;
  });

  const baseUrl = process.env.APP_URL?.trim() || "http://localhost:3000";
  void sendEmail({
    to: d.email,
    subject: "Verify your Stravix Gear account",
    text: `Welcome to Stravix Gear. Verify your email: ${baseUrl}/api/v1/auth/verify?token=${token}`,
  });

  await createSession(u.id);
  await mergeGuestCart(u.id);
  return { id: u.id };
});

on("POST", "auth/login", async ({ body, ip }) => {
  const d = z.object({ email, password: z.string().min(1) }).parse(body);
  await enforceLimit(`login:${ip}:${d.email}`, 8, 15 * 60_000, "Too many login attempts. Please wait 15 minutes.");
  const [u] = await db.select().from(S.users).where(and(eq(S.users.email, d.email), isNull(S.users.deletedAt)));
  if (!u || !(await verifyPassword(d.password, u.passwordHash))) throw new HttpError(401, "Invalid email or password");
  if (u.accountStatus !== "active") throw new HttpError(403, "This account has been suspended. Contact support.");
  await createSession(u.id);
  await mergeGuestCart(u.id);
  const roles = await getUserRoles(u.id);
  return { id: u.id, roles, staff: roles.some((r) => r !== "customer") };
});

on("POST", "auth/logout", async () => {
  await destroySession();
  return { ok: true };
});

on("GET", "auth/me", async () => ({ user: await sess() }));

on("POST", "auth/forgot-password", async ({ body, ip }) => {
  await enforceLimit(`forgot:${ip}`, 5, 3600_000, "Too many requests");
  const d = z.object({ email }).parse(body);
  const [u] = await db.select().from(S.users).where(and(eq(S.users.email, d.email), isNull(S.users.deletedAt)));
  if (u) {
    const token = randomBytes(24).toString("hex");
    await db.insert(S.authTokens).values({
      userId: u.id,
      type: "reset",
      tokenHash: createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const baseUrl = process.env.APP_URL?.trim() || "http://localhost:3000";
    void sendEmail({
      to: d.email,
      subject: "Reset your Stravix Gear password",
      text: `Use this link within 1 hour to reset your password: ${baseUrl}/reset-password?token=${token}`,
    });
  }
  return { ok: true, message: "If that email exists, a reset link has been sent." };
});

on("POST", "auth/reset-password", async ({ body, ip }) => {
  await enforceLimit(`reset:${ip}`, 10, 3600_000, "Too many requests");
  const d = z.object({ token: z.string().min(10), password }).parse(body);
  const h = createHash("sha256").update(d.token).digest("hex");
  const newHash = await hashPassword(d.password);
  await db.transaction(async (tx) => {
    const [t] = await tx
      .select()
      .from(S.authTokens)
      .where(and(eq(S.authTokens.tokenHash, h), eq(S.authTokens.type, "reset"), isNull(S.authTokens.usedAt)));
    if (!t || t.expiresAt < new Date()) throw new HttpError(400, "This reset link is invalid or has expired");
    await tx.update(S.users).set({ passwordHash: newHash, updatedAt: new Date() }).where(eq(S.users.id, t.userId));
    await tx.update(S.authTokens).set({ usedAt: new Date() }).where(eq(S.authTokens.id, t.id));
  });
  return { ok: true };
});

on("GET", "auth/verify", async ({ url }) => {
  const raw = url.searchParams.get("token") ?? "";
  if (raw.length < 10) throw new HttpError(400, "Invalid or expired link");
  const h = createHash("sha256").update(raw).digest("hex");
  await db.transaction(async (tx) => {
    const [t] = await tx
      .select()
      .from(S.authTokens)
      .where(and(eq(S.authTokens.tokenHash, h), eq(S.authTokens.type, "verify"), isNull(S.authTokens.usedAt)));
    if (!t || t.expiresAt < new Date()) throw new HttpError(400, "Invalid or expired link");
    await tx.update(S.users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(S.users.id, t.userId));
    await tx.update(S.authTokens).set({ usedAt: new Date() }).where(eq(S.authTokens.id, t.id));
  });
  return { ok: true, verified: true };
});

/* ───────────── ACCOUNT ───────────── */
on("PATCH", "account/profile", async ({ body }) => {
  const u = await requireUser();
  const d = z.object({ fullName: z.string().trim().min(2).max(160), phone: phone.optional().or(z.literal("")) }).parse(body);
  await db.update(S.users).set({ fullName: d.fullName, phone: d.phone || null, updatedAt: new Date() }).where(eq(S.users.id, u.id));
  return { ok: true };
});

on("POST", "account/password", async ({ body, ip }) => {
  const u = await requireUser();
  await enforceLimit(`pw:${u.id}:${ip}`, 5, 900_000, "Too many attempts");
  const d = z.object({ current: z.string(), password }).parse(body);
  const [row] = await db.select().from(S.users).where(eq(S.users.id, u.id));
  if (!row || !(await verifyPassword(d.current, row.passwordHash))) {
    throw new HttpError(400, "Current password is incorrect");
  }
  await db.update(S.users).set({ passwordHash: await hashPassword(d.password), updatedAt: new Date() }).where(eq(S.users.id, u.id));
  return { ok: true };
});

const addrSchema = z.object({
  recipientName: z.string().trim().min(2).max(160),
  phone,
  addressLine1: z.string().trim().min(3).max(255),
  addressLine2: z.string().max(255).optional(),
  city: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  postalCode: z.string().max(20).optional(),
  isDefault: z.boolean().optional(),
});

on("GET", "account/addresses", async () => {
  const u = await requireUser();
  return { items: await db.select().from(S.addresses).where(eq(S.addresses.userId, u.id)) };
});
on("POST", "account/addresses", async ({ body }) => {
  const u = await requireUser();
  const d = addrSchema.parse(body);
  return db.transaction(async (tx) => {
    if (d.isDefault) await tx.update(S.addresses).set({ isDefault: false }).where(eq(S.addresses.userId, u.id));
    const [a] = await tx.insert(S.addresses).values({ ...d, userId: u.id }).returning();
    return a;
  });
});
on("DELETE", "account/addresses/:id", async ({ p }) => {
  const u = await requireUser();
  await db.delete(S.addresses).where(and(eq(S.addresses.id, uuid.parse(p.id)), eq(S.addresses.userId, u.id)));
  return { ok: true };
});

/* ───────────── CATALOG ───────────── */
on("GET", "products", async ({ url }) => {
  const g = (k: string) => url.searchParams.get(k) ?? undefined;
  return listProducts({
    q: g("q"),
    category: g("category"),
    brand: g("brand"),
    minPrice: g("minPrice") ? Number(g("minPrice")) : undefined,
    maxPrice: g("maxPrice") ? Number(g("maxPrice")) : undefined,
    inStock: g("stock") === "in",
    minWarranty: g("warranty") ? Number(g("warranty")) : undefined,
    condition: g("condition"),
    sort: g("sort"),
    page: Number(g("page") ?? 1),
    pageSize: Math.min(48, Math.max(1, Number(g("pageSize") ?? 12))),
    ids: g("ids")?.split(",").filter((x) => uuid.safeParse(x).success),
    featured: g("featured") === "1",
    onSale: g("onSale") === "1",
  });
});

on("GET", "products/:slug", async ({ p }) => {
  const r = await getProductBySlug(p.slug);
  if (!r || r.product.status !== "published") throw new HttpError(404, "Product not found");
  return r;
});

on("POST", "products/:slug/reviews", async ({ p, body }) => {
  const u = await requireUser();
  const d = z.object({ rating: z.number().int().min(1).max(5), text: z.string().trim().max(2000).optional() }).parse(body);
  const [prod] = await db.select().from(S.products).where(and(eq(S.products.slug, p.slug), isNull(S.products.deletedAt)));
  if (!prod) throw new HttpError(404, "Product not found");
  const [oi] = await q<{ id: string }>(
    sql`select oi.id from order_items oi join orders o on o.id=oi.order_id where o.user_id=${u.id}::uuid and oi.product_id=${prod.id}::uuid and o.order_status in ('confirmed','processing','ready_for_pickup','shipped','out_for_delivery','delivered') limit 1`,
  );
  if (!oi) throw new HttpError(403, "Only customers who purchased this product can review it");
  await db.transaction(async (tx) => {
    await tx.delete(S.productReviews).where(and(eq(S.productReviews.userId, u.id), eq(S.productReviews.productId, prod.id)));
    await tx.insert(S.productReviews).values({ userId: u.id, productId: prod.id, orderItemId: oi.id, rating: d.rating, reviewText: d.text });
  });
  return { ok: true };
});

on("GET", "categories", async () => ({ items: await getCategoryTree() }));
on("GET", "brands", async () => ({ items: await getBrands() }));
on("GET", "compare", async ({ url }) => {
  const ids = (url.searchParams.get("ids") ?? "").split(",").filter((x) => uuid.safeParse(x).success).slice(0, 4);
  if (!ids.length) return { items: [] };
  const { items } = await listProducts({ ids, pageSize: 4 });
  const specs = await Promise.all(items.map((i) => getSpecs(i.id)));
  return { items: items.map((i, k) => ({ ...i, specs: specs[k] })) };
});
on("GET", "wishlist", async () => {
  const u = await requireUser();
  const ids = (await db.select({ id: S.wishlists.productId }).from(S.wishlists).where(eq(S.wishlists.userId, u.id))).map((r) => r.id);
  return { ids, items: ids.length ? (await listProducts({ ids, pageSize: 48 })).items : [] };
});
on("POST", "wishlist", async ({ body }) => {
  const u = await requireUser();
  const { productId } = z.object({ productId: uuid }).parse(body);
  const del = await db
    .delete(S.wishlists)
    .where(and(eq(S.wishlists.userId, u.id), eq(S.wishlists.productId, productId)))
    .returning();
  if (del.length) return { wished: false };
  await db.insert(S.wishlists).values({ userId: u.id, productId }).onConflictDoNothing();
  return { wished: true };
});

/* ───────────── CART ───────────── */
const cartOut = async () => {
  const u = await sess();
  return getCartView(u?.id ?? null);
};
on("GET", "cart", cartOut);
on("POST", "cart/items", async ({ body }) => {
  const d = z.object({ productId: uuid, quantity: z.number().int().min(1).max(20).default(1) }).parse(body);
  const u = await sess();
  const cartId = (await getCartId(u?.id ?? null, true))!;
  const [pr] = await db
    .select()
    .from(S.products)
    .where(and(eq(S.products.id, d.productId), isNull(S.products.deletedAt), eq(S.products.status, "published")));
  if (!pr) throw new HttpError(404, "Product not available");
  await db
    .insert(S.cartItems)
    .values({ cartId, productId: d.productId, quantity: d.quantity })
    .onConflictDoUpdate({
      target: [S.cartItems.cartId, S.cartItems.productId],
      set: { quantity: sql`least(20, ${S.cartItems.quantity} + ${d.quantity})` },
    });
  return cartOut();
});
on("PATCH", "cart/items/:id", async ({ p, body }) => {
  const d = z.object({ quantity: z.number().int().min(1).max(20) }).parse(body);
  const u = await sess();
  const cartId = await getCartId(u?.id ?? null);
  if (!cartId) throw new HttpError(404, "No cart");
  await db
    .update(S.cartItems)
    .set({ quantity: d.quantity })
    .where(and(eq(S.cartItems.cartId, cartId), eq(S.cartItems.productId, uuid.parse(p.id))));
  return cartOut();
});
on("DELETE", "cart/items/:id", async ({ p }) => {
  const u = await sess();
  const cartId = await getCartId(u?.id ?? null);
  if (cartId) {
    await db
      .delete(S.cartItems)
      .where(and(eq(S.cartItems.cartId, cartId), eq(S.cartItems.productId, uuid.parse(p.id))));
  }
  return cartOut();
});
on("POST", "cart/coupon", async ({ body }) => {
  const { code: c } = z.object({ code: z.string().trim().max(40) }).parse(body);
  const u = await sess();
  const cartId = (await getCartId(u?.id ?? null, true))!;
  const view = await getCartView(u?.id ?? null);
  const r = await evaluateCoupon(c, view.subtotal);
  if (r.error) throw new HttpError(400, r.error);
  await db.update(S.carts).set({ couponCode: c.toUpperCase() }).where(eq(S.carts.id, cartId));
  return cartOut();
});
on("DELETE", "cart/coupon", async () => {
  const u = await sess();
  const cartId = await getCartId(u?.id ?? null);
  if (cartId) await db.update(S.carts).set({ couponCode: null }).where(eq(S.carts.id, cartId));
  return cartOut();
});

/* ───────────── ORDERS & PAYMENTS ───────────── */
on("POST", "orders", async ({ req, body }) => {
  const u = await requireUser();
  await enforceLimit(`order:${u.id}`, 10, 600_000, "Too many orders. Slow down.");
  const d = z
    .object({
      name: z.string().trim().min(2).max(160),
      email,
      phone,
      deliveryMethod: z.enum(["home_delivery", "store_pickup", "click_collect"]),
      pickupStoreId: uuid.optional().nullable(),
      address: z.string().trim().max(255).optional(),
      city: z.string().trim().max(100).optional(),
      district: z.string().trim().max(100).optional(),
      postalCode: z.string().max(20).optional(),
      instructions: z.string().max(500).optional(),
      paymentMethod: z.enum(["card", "bank_transfer", "cod", "local_wallet"]),
      saveAddress: z.boolean().optional(),
      idempotencyKey: z.string().trim().min(8).max(120).optional(),
    })
    .parse(body);

  const headerKey = req.headers.get("idempotency-key")?.trim();
  const idempotencyKey = headerKey || d.idempotencyKey || null;

  // Read and lock the cart atomically inside placeOrder's transaction to prevent duplicate orders.
  const order = await placeOrder({
    ...d,
    userId: u.id,
    fromCart: true,
    idempotencyKey,
  });

  if (d.saveAddress && d.address && d.city && d.district) {
    await db
      .insert(S.addresses)
      .values({
        userId: u.id,
        recipientName: d.name,
        phone: d.phone,
        addressLine1: d.address,
        city: d.city,
        district: d.district,
        postalCode: d.postalCode,
      })
      .catch((error) => {
        console.error("[address-save]", u.id, error instanceof Error ? error.message : "unknown error");
      });
  }

  const payment =
    d.paymentMethod === "card" || d.paymentMethod === "local_wallet"
      ? await initializePayment(order.orderNumber, u.id)
      : null;
  return { orderNumber: order.orderNumber, total: order.totalAmount, payment };
});

on("GET", "orders", async () => {
  const u = await requireUser();
  return {
    items: await db
      .select()
      .from(S.orders)
      .where(and(eq(S.orders.userId, u.id), isNull(S.orders.deletedAt)))
      .orderBy(desc(S.orders.createdAt)),
  };
});

on("GET", "orders/:orderNumber", async ({ p, url, ip }) => {
  const d = await getOrderDetail({ orderNumber: p.orderNumber.toUpperCase() });
  const u = await sess();
  const mail = url.searchParams.get("email")?.toLowerCase();
  const owner = u && d && (d.order.user_id === u.id || u.roles.some((r) => r !== "customer"));
  if (!owner) {
    await enforceLimit(`track:${ip}`, 20, 600_000, "Too many lookups");
    if (!d || !mail || String(d.order.customer_email ?? "").toLowerCase() !== mail) {
      throw new HttpError(404, "Order not found. Check the order number and email.");
    }
  }
  if (!d) throw new HttpError(404, "Order not found");
  return d;
});

on("POST", "payments/initialize", async ({ body }) => {
  const u = await requireUser();
  const d = z.object({ orderNumber: z.string() }).parse(body);
  return initializePayment(d.orderNumber, u.id);
});
on("POST", "payments/webhook", async ({ body }) => {
  const raw = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  return processWebhook(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? "")])));
});
on("POST", "payments/sandbox", async ({ body }) => {
  const u = await requireUser();
  const d = z.object({ orderNumber: z.string(), outcome: z.enum(["success", "failed"]) }).parse(body);
  return sandboxPay(d.orderNumber, u.id, d.outcome);
});
on("GET", "payments/:id", async ({ p }) => {
  const u = await requireUser();
  const [r] = await q<{ user_id: string | null }>(
    sql`select p.*, o.user_id, o.order_number from payments p join orders o on o.id=p.order_id where p.id=${uuid.parse(p.id)}::uuid`,
  );
  if (!r || (r.user_id !== u.id && !u.roles.some((x) => x !== "customer"))) throw new HttpError(404, "Not found");
  return r;
});

/* ───────────── PC BUILDER ───────────── */
on("GET", "pc-builder/components", async ({ url }) => ({
  items: await getBuilderComponents(url.searchParams.get("type") ?? "cpu", url.searchParams.get("q") ?? undefined),
  types: COMPONENT_TYPES,
}));

const buildSchema = z.object({
  items: z.array(z.object({ type: z.string(), productId: uuid, quantity: z.number().int().min(1).max(8).optional() })).max(14),
});

async function evalBuild(items: { type: string; productId: string; quantity?: number }[]) {
  if (!items.length) {
    return {
      checks: [],
      overall: "verify" as const,
      missing: COMPONENT_TYPES.filter((t) => t.required).map((t) => t.label),
      parts: [],
      total: 0,
    };
  }
  const uniqueIds = [...new Set(items.map((i) => i.productId))];
  const idList = sql.join(uniqueIds.map((id) => sql`${id}::uuid`), sql`, `);
  const rows = await q<{ id: string; name: string; price: number; stock: number; image: string | null; verification_status: "verified" | "needs_review" }>(sql`
    select p.id, p.name, p.selling_price::float as price, p.verification_status,
      coalesce((select sum(i.quantity_on_hand - i.quantity_reserved) from inventory i where i.product_id=p.id),0)::int as stock,
      (select image_url from product_images pi where pi.product_id=p.id and pi.status='approved' order by display_order limit 1) as image
    from products p
    where p.id in (${idList}) and p.deleted_at is null
  `);
  const specs = await q<{ product_id: string; n: string; v: string }>(
    sql`select product_id, specification_name as n, specification_value as v from product_specifications where product_id in (${idList})`,
  );
  const parts = items.flatMap((it) => {
    const r = rows.find((x) => x.id === it.productId);
    if (!r) return [];
    const qty = Math.max(1, it.quantity ?? 1);
    return [
      {
        type: it.type,
        productId: r.id,
        name: r.name,
        price: r.price,
        stock: r.stock,
        image: r.image,
        verified: r.verification_status === "verified",
        quantity: qty,
        specs: Object.fromEntries(specs.filter((s) => s.product_id === r.id).map((s) => [s.n, s.v])) as Record<string, string>,
      },
    ];
  });
  const res = runChecks(parts);
  return {
    ...res,
    parts: parts.map(({ specs: _s, ...rest }) => {
      void _s;
      return rest;
    }),
    total: parts.reduce((s, x) => s + x.price * x.quantity, 0),
  };
}

on("POST", "pc-builder/compatibility-check", async ({ body }) => evalBuild(buildSchema.parse(body).items));

on("POST", "pc-builder/builds", async ({ body }) => {
  const u = await requireUser();
  const d = buildSchema.extend({ id: uuid.optional(), name: z.string().trim().min(2).max(160) }).parse(body);
  const ev = await evalBuild(d.items);
  const result = await db.transaction(async (tx) => {
    let buildId = d.id;
    if (buildId) {
      const [own] = await tx
        .select()
        .from(S.pcBuilds)
        .where(and(eq(S.pcBuilds.id, buildId), eq(S.pcBuilds.userId, u.id)));
      if (!own) throw new HttpError(404, "Build not found");
      await tx
        .update(S.pcBuilds)
        .set({ buildName: d.name, totalPrice: String(ev.total), compatibilityStatus: ev.overall, updatedAt: new Date() })
        .where(eq(S.pcBuilds.id, buildId));
      await tx.delete(S.pcBuildItems).where(eq(S.pcBuildItems.pcBuildId, buildId));
    } else {
      const [nb] = await tx
        .insert(S.pcBuilds)
        .values({
          userId: u.id,
          buildName: d.name,
          totalPrice: String(ev.total),
          compatibilityStatus: ev.overall,
          shareCode: code("B", 8),
        })
        .returning({ id: S.pcBuilds.id });
      buildId = nb.id;
    }
    for (const pt of ev.parts) {
      await tx.insert(S.pcBuildItems).values({
        pcBuildId: buildId,
        productId: pt.productId,
        componentType: pt.type,
        quantity: pt.quantity,
        priceSnapshot: String(pt.price),
      });
    }
    return buildId;
  });
  return { id: result };
});

on("GET", "pc-builder/builds", async () => {
  const u = await requireUser();
  return {
    items: await db
      .select()
      .from(S.pcBuilds)
      .where(eq(S.pcBuilds.userId, u.id))
      .orderBy(desc(S.pcBuilds.updatedAt)),
  };
});

// Separate public endpoint for share-code lookup (never exposes private userId).
on("GET", "pc-builder/share/:code", async ({ p }) => {
  const shareCode = p.code.trim();
  if (!/^B-[A-Z0-9]{6,12}$/i.test(shareCode) && !/^BLD-\d{4}$/i.test(shareCode)) {
    throw new HttpError(404, "Shared build not found");
  }
  const [b] = await db.select().from(S.pcBuilds).where(eq(S.pcBuilds.shareCode, shareCode));
  if (!b) throw new HttpError(404, "Shared build not found");
  const items = await db.select().from(S.pcBuildItems).where(eq(S.pcBuildItems.pcBuildId, b.id));
  const mapped = items.map((i) => ({ type: i.componentType, productId: i.productId, quantity: i.quantity }));
  return {
    build: {
      buildName: b.buildName,
      totalPrice: b.totalPrice,
      compatibilityStatus: b.compatibilityStatus,
      shareCode: b.shareCode,
    },
    items: mapped,
    evaluation: await evalBuild(mapped),
  };
});

// Private build lookup strictly requires ownership (or staff).
on("GET", "pc-builder/builds/:id", async ({ p }) => {
  const u = await requireUser();
  const id = uuid.parse(p.id);
  const [b] = await db.select().from(S.pcBuilds).where(eq(S.pcBuilds.id, id));
  const staff = u.roles.some((r) => r !== "customer");
  if (!b || (b.userId !== u.id && !staff)) throw new HttpError(404, "Build not found");
  const items = await db.select().from(S.pcBuildItems).where(eq(S.pcBuildItems.pcBuildId, b.id));
  const mapped = items.map((i) => ({ type: i.componentType, productId: i.productId, quantity: i.quantity }));
  return { build: b, items: mapped, evaluation: await evalBuild(mapped) };
});

on("DELETE", "pc-builder/builds/:id", async ({ p }) => {
  const u = await requireUser();
  await db.delete(S.pcBuilds).where(and(eq(S.pcBuilds.id, uuid.parse(p.id)), eq(S.pcBuilds.userId, u.id)));
  return { ok: true };
});

on("POST", "pc-builder/add-to-cart", async ({ body }) => {
  const d = buildSchema.parse(body);
  const evaluation = await evalBuild(d.items);
  if (evaluation.overall === "verify") {
    throw new HttpError(409, "Verify the selected products' specifications before adding this build to your cart.");
  }
  if (evaluation.overall === "incompatible") {
    throw new HttpError(409, "Resolve the PC compatibility issues before adding this build to your cart.");
  }
  const u = await sess();
  const cartId = (await getCartId(u?.id ?? null, true))!;
  for (const it of d.items) {
    const [pr] = await db
      .select({ id: S.products.id })
      .from(S.products)
      .where(and(eq(S.products.id, it.productId), isNull(S.products.deletedAt), eq(S.products.status, "published")));
    if (!pr) continue;
    const qty = it.quantity ?? 1;
    await db
      .insert(S.cartItems)
      .values({ cartId, productId: it.productId, quantity: qty })
      .onConflictDoUpdate({
        target: [S.cartItems.cartId, S.cartItems.productId],
        set: { quantity: sql`least(20, ${S.cartItems.quantity} + ${qty})` },
      });
  }
  return cartOut();
});

/* ───────────── QUOTATIONS / WARRANTY / SUPPORT ───────────── */
on("POST", "quotations", async ({ body, ip }) => {
  await enforceLimit(`qt:${ip}`, 8, 3600_000, "Too many requests");
  const d = z
    .object({
      name: z.string().trim().min(2).max(160),
      email,
      phone,
      business: z.string().max(160).optional(),
      location: z.string().max(255).optional(),
      requirements: z.string().max(3000).optional(),
      items: z
        .array(
          z.object({
            productId: uuid.optional(),
            description: z.string().trim().min(2).max(400),
            quantity: z.number().int().min(1).max(10000),
          }),
        )
        .min(1)
        .max(40),
    })
    .parse(body);
  const u = await sess();
  const qt = await createQuotation(u, d);
  return { quotationNumber: qt.quotationNumber };
});
on("GET", "quotations", async () => {
  const u = await requireUser();
  return {
    items: await db.select().from(S.quotations).where(eq(S.quotations.userId, u.id)).orderBy(desc(S.quotations.createdAt)),
  };
});
on("POST", "quotations/:id/respond", async ({ p, body }) => {
  const u = await requireUser();
  const { approve } = z.object({ approve: z.boolean() }).parse(body);
  const [qt] = await db
    .select()
    .from(S.quotations)
    .where(and(eq(S.quotations.id, uuid.parse(p.id)), eq(S.quotations.userId, u.id)));
  if (!qt || !["sent", "quoted"].includes(qt.status)) throw new HttpError(409, "This quotation cannot be updated");
  await db.update(S.quotations).set({ status: approve ? "approved" : "rejected", updatedAt: new Date() }).where(eq(S.quotations.id, qt.id));
  return { ok: true };
});

on("POST", "warranty/claims", async ({ form, body }) => {
  const u = await requireUser();
  const src = form ? { orderItemId: form.get("orderItemId"), serial: form.get("serial"), issue: form.get("issue") } : body;
  const d = z.object({ orderItemId: uuid, serial: z.string().trim().min(3).max(100), issue: z.string().trim().min(10).max(3000) }).parse(src);
  const files = form ? (form.getAll("files").filter((f) => f instanceof File && f.size > 0) as File[]) : [];
  const c = await createClaim(u.id, { ...d, files });
  return { claimNumber: c.claimNumber };
});
on("GET", "warranty/claims", async () => {
  const u = await requireUser();
  return {
    items: await db
      .select()
      .from(S.warrantyClaims)
      .where(eq(S.warrantyClaims.userId, u.id))
      .orderBy(desc(S.warrantyClaims.submittedAt)),
  };
});

on("POST", "support/tickets", async ({ body, ip }) => {
  await enforceLimit(`tk:${ip}`, 8, 3600_000, "Too many requests");
  const u = await sess();
  const d = z
    .object({
      name: z.string().trim().max(160).optional(),
      email: email.optional(),
      subject: z.string().trim().min(3).max(255),
      description: z.string().trim().min(5).max(4000),
      priority: z.enum(["low", "normal", "high"]).optional(),
    })
    .parse(body);
  if (!u && (!d.name || !d.email)) throw new HttpError(400, "Name and email are required");
  const [t] = await db
    .insert(S.supportTickets)
    .values({
      userId: u?.id,
      guestName: d.name,
      guestEmail: d.email,
      subject: d.subject,
      description: d.description,
      priority: d.priority ?? "normal",
    })
    .returning();
  await db.insert(S.notifications).values({
    userId: null,
    title: "New support ticket",
    message: d.subject,
    notificationType: "admin_support",
  });
  return { id: t.id };
});

on("GET", "support/tickets", async () => {
  const u = await requireUser();
  return {
    items: await db
      .select()
      .from(S.supportTickets)
      .where(eq(S.supportTickets.userId, u.id))
      .orderBy(desc(S.supportTickets.createdAt)),
  };
});

on("GET", "support/tickets/:id", async ({ p }) => {
  const u = await requireUser();
  const id = uuid.parse(p.id);
  const [t] = await db.select().from(S.supportTickets).where(eq(S.supportTickets.id, id));
  const staff = u.roles.some((r) => ["administrator", "support_officer"].includes(r));
  if (!t || (t.userId !== u.id && !staff)) throw new HttpError(404, "Ticket not found");
  const messages = await q<{ id: string; message: string; created_at: Date; sender_id: string | null; sender_name: string | null }>(
    sql`select m.id, m.message, m.created_at, m.sender_id, u.full_name as sender_name from support_messages m left join users u on u.id = m.sender_id where m.ticket_id = ${id}::uuid order by m.created_at asc`,
  );
  return { ticket: t, messages };
});

on("POST", "support/tickets/:id/messages", async ({ p, body }) => {
  const u = await requireUser();
  const id = uuid.parse(p.id);
  const { message } = z.object({ message: z.string().trim().min(1).max(4000) }).parse(body);
  const [t] = await db.select().from(S.supportTickets).where(eq(S.supportTickets.id, id));
  const staff = u.roles.some((r) => ["administrator", "support_officer"].includes(r));
  if (!t || (t.userId !== u.id && !staff)) throw new HttpError(404, "Ticket not found");
  if (t.status === "closed" && !staff) throw new HttpError(409, "This ticket is closed");
  await db.insert(S.supportMessages).values({ ticketId: id, senderId: u.id, message });
  if (staff && t.status === "open") {
    await db.update(S.supportTickets).set({ status: "answered" }).where(eq(S.supportTickets.id, id));
  } else if (!staff && t.status === "answered") {
    await db.update(S.supportTickets).set({ status: "open" }).where(eq(S.supportTickets.id, id));
  }
  return { ok: true };
});

on("POST", "newsletter", async ({ body, ip }) => {
  await enforceLimit(`nl:${ip}`, 5, 3600_000, "Too many requests");
  const d = z.object({ email }).parse(body);
  await db.insert(S.newsletterSubscribers).values({ email: d.email }).onConflictDoNothing();
  return { ok: true };
});

on("GET", "files/:name", async ({ p, url }) => {
  const buf = await readSignedFile(p.name, url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "");
  const type = p.name.endsWith(".pdf")
    ? "application/pdf"
    : p.name.endsWith(".png")
      ? "image/png"
      : p.name.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

/* ───────────── ADMIN ───────────── */
on("POST", "admin/products/images", async ({ form }) => {
  await requireSection("products_write");
  if (!form) throw new HttpError(400, "A multipart image upload is required");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "Select an image to upload");
  if (file.size > 10 * 1024 * 1024) throw new HttpError(400, "Images must be under 10 MB");

  const types: Record<string, { ext: ".jpg" | ".png" | ".webp"; magic: number[] }> = {
    "image/jpeg": { ext: ".jpg", magic: [0xff, 0xd8, 0xff] },
    "image/png": { ext: ".png", magic: [0x89, 0x50, 0x4e, 0x47] },
    "image/webp": { ext: ".webp", magic: [0x52, 0x49, 0x46, 0x46] },
  };
  const type = types[file.type];
  if (!type) throw new HttpError(400, "Only JPG, PNG or WebP images are allowed");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!type.magic.every((b, i) => buf[i] === b)) throw new HttpError(400, "File content does not match its image type");

  const uploadDir = path.join(process.cwd(), "public", "uploads", "products");
  await mkdir(uploadDir, { recursive: true });
  const name = `${randomBytes(16).toString("hex")}${type.ext}`;
  await writeFile(path.join(uploadDir, name), buf);
  return { url: `/uploads/products/${name}` };
});

const productInput = z.object({
  sku: z.string().trim().min(2).max(60),
  barcode: z.string().trim().max(60).optional().nullable().transform((v) => v || null),
  name: z.string().trim().min(3).max(255),
  modelNumber: z.string().max(100).optional().nullable(),
  description: z.string().max(10000).optional().nullable(),
  brandId: uuid.optional().nullable(),
  categoryId: uuid.optional().nullable(),
  condition: z.enum(["new", "refurbished", "used"]).default("new"),
  costPrice: money,
  sellingPrice: money,
  originalPrice: money.optional().nullable(),
  warrantyMonths: z.coerce.number().int().min(0).max(120),
  warrantyTerms: z.string().max(3000).optional().nullable(),
  status: z.enum(["published", "draft"]).default("published"),
  verificationStatus: z.enum(["verified", "needs_review"]).default("needs_review"),
  imageStatus: z.enum(["verified", "needs_review"]).default("needs_review"),
  verificationUrl: z.string().url().max(1000).optional().nullable().or(z.literal("")),
  imageSourceUrl: z.string().url().max(1000).optional().nullable().or(z.literal("")),
  isFeatured: z.boolean().default(false),
  images: z.array(z.string().trim().max(1000)).max(12).default([]),
  specs: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        value: z.string().trim().min(1).max(255),
        unit: z.string().max(30).optional().nullable(),
      }),
    )
    .max(60)
    .default([]),
}).superRefine((product, ctx) => {
  if (product.verificationStatus === "verified" && !product.verificationUrl) {
    ctx.addIssue({ code: "custom", path: ["verificationUrl"], message: "Add the manufacturer or authorized product page before verifying product details." });
  }
  if (product.imageStatus === "verified" && !product.images.length) {
    ctx.addIssue({ code: "custom", path: ["images"], message: "Add at least one product image before verifying the image." });
  }
  if (product.imageStatus === "verified" && !product.imageSourceUrl) {
    ctx.addIssue({ code: "custom", path: ["imageSourceUrl"], message: "Add the official or authorized source URL before verifying the image." });
  }
});

const prodVals = (d: z.infer<typeof productInput>) => ({
  sku: d.sku,
  barcode: d.barcode,
  name: d.name,
  modelNumber: d.modelNumber,
  description: d.description,
  brandId: d.brandId,
  categoryId: d.categoryId,
  condition: d.condition,
  costPrice: String(d.costPrice),
  sellingPrice: String(d.sellingPrice),
  originalPrice: d.originalPrice ? String(d.originalPrice) : null,
  warrantyMonths: d.warrantyMonths,
  warrantyTerms: d.warrantyTerms,
  status: d.status,
  verificationStatus: d.verificationStatus,
  imageStatus: d.imageStatus,
  verificationUrl: d.verificationUrl || null,
  imageSourceUrl: d.imageSourceUrl || null,
  isFeatured: d.isFeatured,
  updatedAt: new Date(),
});

async function saveExtras(tx: Tx, id: string, d: z.infer<typeof productInput>) {
  // Preserve verification metadata for images that survive the edit; URLs added through the
  // product form are explicit administrator uploads, so they enter as approved manual images.
  const previous = await q<{
    image_url: string;
    status: string;
    source: string;
    provider: string | null;
    source_url: string | null;
    sha256: string | null;
    width: number | null;
    height: number | null;
    bytes: number | null;
    license: string | null;
    license_url: string | null;
    attribution: string | null;
  }>(sql`select image_url, status, source, provider, source_url, sha256, width, height, bytes,
                license, license_url, attribution
         from product_images where product_id = ${id}::uuid`);
  const keep = new Map(previous.map((r) => [r.image_url, r]));

  await tx.delete(S.productImages).where(eq(S.productImages.productId, id));
  await tx.delete(S.productSpecifications).where(eq(S.productSpecifications.productId, id));
  for (const [i, imageUrl] of d.images.filter(Boolean).entries()) {
    const prev = keep.get(imageUrl);
    await tx.insert(S.productImages).values({
      productId: id,
      imageUrl,
      altText: d.name,
      displayOrder: i,
      status: prev?.status ?? "approved",
      prevStatus: null,
      source: prev?.source ?? "manual",
      provider: prev?.provider ?? null,
      sourceUrl: prev?.source_url ?? null,
      sha256: prev?.sha256 ?? null,
      width: prev?.width ?? null,
      height: prev?.height ?? null,
      bytes: prev?.bytes ?? null,
      license: prev?.license ?? null,
      licenseUrl: prev?.license_url ?? null,
      attribution: prev?.attribution ?? null,
      updatedAt: new Date(),
    });
  }
  for (const s of d.specs) {
    await tx.insert(S.productSpecifications).values({
      productId: id,
      specificationName: s.name,
      specificationValue: s.value,
      specificationUnit: s.unit || null,
    });
  }
}

// Product mutations restricted strictly to administrator & inventory_manager ("products_write").
on("POST", "admin/products", async ({ body, ip }) => {
  const u = await requireSection("products_write");
  const d = productInput.parse(body);
  const id = await db.transaction(async (tx) => {
    const [pr] = await tx
      .insert(S.products)
      .values({ ...prodVals(d), slug: `${slugify(d.name)}-${randomBytes(2).toString("hex")}` })
      .returning();
    await saveExtras(tx, pr.id, d);
    return pr.id;
  });
  await logAction(u.id, "product.create", "product", id, ip);
  return { id };
});

on("PATCH", "admin/products/:id", async ({ p, body, ip }) => {
  const u = await requireSection("products_write");
  const d = productInput.parse(body);
  const id = uuid.parse(p.id);
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(S.products)
      .set(prodVals(d))
      .where(and(eq(S.products.id, id), isNull(S.products.deletedAt)))
      .returning({ id: S.products.id });
    if (!updated.length) throw new HttpError(404, "Product not found");
    await saveExtras(tx, id, d);
  });
  await logAction(u.id, "product.update", "product", id, ip);
  return { ok: true };
});

on("DELETE", "admin/products/:id", async ({ p, ip }) => {
  const u = await requireSection("products_write");
  const id = uuid.parse(p.id);
  const updated = await db
    .update(S.products)
    .set({ deletedAt: new Date(), status: "draft", updatedAt: new Date() })
    .where(and(eq(S.products.id, id), isNull(S.products.deletedAt)))
    .returning({ id: S.products.id });
  if (!updated.length) throw new HttpError(404, "Product not found");
  await logAction(u.id, "product.delete", "product", id, ip);
  return { ok: true };
});

/* ───────────── ADMIN: product image management ───────────── */

on("GET", "admin/images/stats", async () => {
  await requireSection("products");
  return imageStats();
});

on("GET", "admin/images/list", async ({ url }) => {
  await requireSection("products");
  const sp = url.searchParams;
  return listProductsForImages({
    status: sp.get("status") ?? "all",
    search: sp.get("q") ?? "",
    page: Number(sp.get("page") ?? 1) || 1,
  });
});

on("GET", "admin/images/detail/:id", async ({ p }) => {
  await requireSection("products");
  return getProductImages(uuid.parse(p.id));
});

on("GET", "admin/images/search", async ({ url, ip }) => {
  await requireSection("products");
  await enforceLimit(`imgsearch:${ip}`, 40, 60_000, "Too many image searches in a minute — wait a moment and try again.");
  const sp = url.searchParams;
  const provider = (sp.get("provider") ?? "auto") as "auto" | "openverse" | "wikimedia";
  if (!["auto", "openverse", "wikimedia"].includes(provider)) throw new HttpError(400, "Unknown image provider");
  let query = (sp.get("q") ?? "").trim();
  if (!query) {
    const productId = sp.get("productId");
    if (!productId) throw new HttpError(400, "Enter a search query — the exact model number works best");
    const [p] = await q<{ name: string; model_number: string | null; sku: string; brand: string | null }>(sql`
      select p.name, p.model_number, p.sku, b.name as brand
      from products p left join brands b on b.id = p.brand_id
      where p.id = ${productId}::uuid and p.deleted_at is null
    `);
    if (!p) throw new HttpError(404, "Product not found");
    query = suggestedQuery({ name: p.name, brand: p.brand, modelNumber: p.model_number, sku: p.sku });
  }
  if (query.length < 3) throw new HttpError(400, "Enter a search query — the exact model number works best");
  try {
    const { items, notes } = await searchImages(query, provider, { limit: 24 });
    return { query, provider, items, notes };
  } catch (e) {
    throw new HttpError(502, (e as Error).message.slice(0, 300));
  }
});

on("POST", "admin/images/assign", async ({ body, ip }) => {
  const u = await requireSection("products_write");
  await enforceLimit(`imgassign:${ip}`, 60, 60_000, "Too many image assignments in a minute — wait a moment and try again.");
  const d = z
    .object({
      productId: uuid,
      url: z.string().trim().min(4).max(2000),
      fallbackUrl: z.string().trim().min(4).max(2000).optional().nullable(),
      alt: z.string().trim().max(255).optional().nullable(),
      role: z.enum(["primary", "gallery"]).default("gallery"),
      approve: z.boolean().default(false),
      provider: z.string().max(40).optional().nullable(),
      license: z.string().max(60).optional().nullable(),
      licenseUrl: z.string().max(500).optional().nullable(),
      attribution: z.string().max(500).optional().nullable(),
      sourcePage: z.string().max(1000).optional().nullable(),
    })
    .parse(body);
  const result = await assignImage({
    productId: d.productId,
    url: d.url,
    fallbackUrl: d.fallbackUrl ?? null,
    alt: d.alt ?? null,
    role: d.role,
    approve: d.approve,
    provider: d.provider ?? null,
    license: d.license ?? null,
    licenseUrl: d.licenseUrl ?? null,
    attribution: d.attribution ?? null,
    sourcePage: d.sourcePage ?? null,
    source: "search",
    sourceUrl: d.sourcePage ?? null,
  });
  await logAction(u.id, "image.assign", "product", d.productId, ip);
  return result;
});

on("POST", "admin/images/upload", async ({ form, ip }) => {
  const u = await requireSection("products_write");
  await enforceLimit(`imgupload:${ip}`, 60, 3600_000, "Hourly image upload limit reached — try again later.");
  if (!form) throw new HttpError(400, "A multipart image upload is required");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "Select an image to upload");
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(400, "Images must be under 10 MB");
  const buf = Buffer.from(await file.arrayBuffer());
  const stored = await storeBuffer(buf); // validates type by magic bytes, normalises, de-duplicates

  const productId = form.get("productId");
  const attach = typeof productId === "string" && uuid.safeParse(productId).success;
  if (attach) {
    const role = form.get("role") === "primary" ? "primary" : "gallery";
    const approve = form.get("approve") === "true";
    const alt = typeof form.get("alt") === "string" ? (form.get("alt") as string) : null;
    const result = await assignImage({ productId: productId as string, url: stored.url, role, approve, source: "upload", alt });
    await logAction(u.id, "image.upload", "product", productId as string, ip);
    return { ...result, url: stored.url };
  }
  return { url: stored.url };
});

on("POST", "admin/images/image-action", async ({ body, ip }) => {
  const u = await requireSection("products_write");
  const d = z
    .object({
      imageId: uuid,
      action: z.enum(["approve", "reject", "delete", "primary", "check"]),
      altText: z.string().trim().max(255).optional().nullable(),
    })
    .parse(body);
  const result = await imageAction(d.imageId, d.action, d.altText ?? null);
  await logAction(u.id, `image.${d.action}`, "image", d.imageId, ip);
  return result;
});

on("POST", "admin/images/verify", async ({ body, ip }) => {
  const u = await requireSection("products_write");
  await enforceLimit(`imgverify:${ip}`, 10, 60_000, "Link verification is limited to 10 runs per minute.");
  const d = z.object({ productIds: z.array(uuid).max(50).optional() }).parse(body ?? {});
  const result = await verifyImages(d.productIds, u.id);
  await logAction(u.id, "image.verify", "product", d.productIds?.[0] ?? undefined, ip);
  return result;
});

on("POST", "admin/images/bulk-search", async ({ body, ip }) => {
  const u = await requireSection("products_write");
  await enforceLimit(`imgbulk:${ip}`, 6, 60_000, "Bulk image searches are limited to 6 batches per minute.");
  const d = z.object({ productIds: z.array(uuid).min(1).max(12) }).parse(body);
  const result = await bulkSearch(d.productIds, u.id);
  await logAction(u.id, "image.bulk_search", "product", d.productIds[0], ip);
  return result;
});

on("GET", "admin/images/candidates", async ({ url }) => {
  await requireSection("products");
  const productId = url.searchParams.get("productId");
  const rows = await q<Record<string, unknown>>(sql`
    select c.id, c.product_id, p.name as product_name, p.sku, c.url, c.thumb_url, c.title, c.provider,
           c.query, c.width, c.height, c.license, c.license_url, c.attribution, c.source_page, c.expires_at
    from image_candidates c join products p on p.id = c.product_id
    ${productId ? sql`where c.product_id = ${productId}::uuid and` : sql`where`}
      c.state = 'new' and c.expires_at > now()
    order by c.created_at desc limit 100
  `);
  return { rows };
});

on("POST", "admin/images/candidate-action", async ({ body, ip }) => {
  const u = await requireSection("products_write");
  const d = z
    .object({
      candidateId: uuid,
      action: z.enum(["assign", "dismiss"]),
      role: z.enum(["primary", "gallery"]).default("gallery"),
      approve: z.boolean().default(false),
    })
    .parse(body);
  const result = await candidateAction(d.candidateId, d.action, { role: d.role, approve: d.approve });
  await logAction(u.id, `image.candidate.${d.action}`, "image", d.candidateId, ip);
  return result;
});

on("POST", "admin/images/import", async ({ body, ip }) => {
  await requireSection("products_write");
  await enforceLimit(`imgimport:${ip}`, 20, 3600_000, "Import previews are limited to 20 per hour.");
  const d = z.object({ csv: z.string().min(10).max(400_000) }).parse(body);
  return previewImport(d.csv);
});

on("POST", "admin/images/import-commit", async ({ body, ip }) => {
  const u = await requireSection("products_write");
  await enforceLimit(`imgcommit:${ip}`, 20, 3600_000, "Import commits are limited to 20 per hour.");
  const d = z
    .object({
      token: z.string().min(8).max(64),
      lines: z.array(z.number().int().min(1).max(100000)).min(1).max(500),
      approve: z.boolean().default(false),
    })
    .parse(body);
  const result = await commitImport({ token: d.token, lines: d.lines, approve: d.approve, userId: u.id });
  await logAction(u.id, "image.import", "product", undefined, ip);
  return result;
});

on("GET", "admin/images/jobs", async () => {
  await requireSection("products");
  return listJobs();
});

const catInput = z.object({
  name: z.string().trim().min(2).max(120),
  parentId: uuid.optional().nullable(),
  description: z.string().max(1000).optional().nullable(),
  imageUrl: z.string().max(1000).optional().nullable(),
  displayOrder: z.coerce.number().int().default(0),
});
on("POST", "admin/categories", async ({ body, ip }) => {
  const u = await requireSection("catalog");
  const d = catInput.parse(body);
  const [c] = await db.insert(S.categories).values({ ...d, slug: slugify(d.name) }).onConflictDoNothing().returning();
  if (!c) throw new HttpError(409, "A category with this name already exists");
  await logAction(u.id, "category.create", "category", c.id, ip);
  return c;
});
on("PATCH", "admin/categories/:id", async ({ p, body, ip }) => {
  const u = await requireSection("catalog");
  const d = catInput.parse(body);
  const id = uuid.parse(p.id);
  const updated = await db.update(S.categories).set(d).where(eq(S.categories.id, id)).returning({ id: S.categories.id });
  if (!updated.length) throw new HttpError(404, "Category not found");
  await logAction(u.id, "category.update", "category", id, ip);
  return { ok: true };
});
on("DELETE", "admin/categories/:id", async ({ p }) => {
  await requireSection("catalog");
  const id = uuid.parse(p.id);
  const [n] = await q<{ n: number }>(
    sql`select (select count(*) from products where category_id=${id}::uuid and deleted_at is null)::int + (select count(*) from categories where parent_id=${id}::uuid)::int as n`,
  );
  if (n.n > 0) throw new HttpError(409, "Category still has products or subcategories");
  const del = await db.delete(S.categories).where(eq(S.categories.id, id)).returning({ id: S.categories.id });
  if (!del.length) throw new HttpError(404, "Category not found");
  return { ok: true };
});

const brandInput = z.object({
  name: z.string().trim().min(1).max(120),
  logoUrl: z.string().max(1000).optional().nullable(),
  description: z.string().max(1000).optional().nullable(),
});
on("POST", "admin/brands", async ({ body }) => {
  await requireSection("catalog");
  const d = brandInput.parse(body);
  const [b] = await db.insert(S.brands).values({ ...d, slug: slugify(d.name) }).onConflictDoNothing().returning();
  if (!b) throw new HttpError(409, "Brand already exists");
  return b;
});
on("PATCH", "admin/brands/:id", async ({ p, body }) => {
  await requireSection("catalog");
  const updated = await db
    .update(S.brands)
    .set(brandInput.parse(body))
    .where(eq(S.brands.id, uuid.parse(p.id)))
    .returning({ id: S.brands.id });
  if (!updated.length) throw new HttpError(404, "Brand not found");
  return { ok: true };
});

on("PATCH", "admin/orders/:id/status", async ({ p, body, ip }) => {
  const u = await requireSection("orders");
  const d = z
    .object({
      status: z.enum(ORDER_STATUSES),
      note: z.string().max(500).optional(),
      courier: z.string().max(120).optional(),
      trackingNumber: z.string().max(80).optional(),
    })
    .parse(body);
  await setOrderStatus(uuid.parse(p.id), d.status, u.id, d.note, { courier: d.courier, trackingNumber: d.trackingNumber });
  await logAction(u.id, `order.status.${d.status}`, "order", p.id, ip);
  return { ok: true };
});

on("POST", "admin/orders/:id/payment", async ({ p, body, ip }) => {
  const u = await requireSection("payments");
  const { action, reference } = z.object({ action: z.enum(["verify", "reject"]), reference: z.string().max(120).optional() }).parse(body);
  const id = uuid.parse(p.id);
  if (action === "verify") {
    await markPaymentPaid(id, u.id, reference);
  } else {
    await db.transaction(async (tx) => {
      await tx.update(S.orders).set({ paymentStatus: "failed", updatedAt: new Date() }).where(eq(S.orders.id, id));
      await tx.update(S.payments).set({ paymentStatus: "failed", note: "Rejected by staff" }).where(eq(S.payments.orderId, id));
    });
  }
  await logAction(u.id, `payment.${action}`, "order", id, ip);
  return { ok: true };
});

on("GET", "admin/inventory", async () => {
  await requireSection("inventory");
  return {
    items: await q(
      sql`select p.id, p.sku, p.name, s.id as store_id, s.name as store, i.quantity_on_hand, i.quantity_reserved, i.low_stock_threshold from inventory i join products p on p.id=i.product_id join stores s on s.id=i.store_id where p.deleted_at is null order by p.name, s.name`,
    ),
  };
});

on("POST", "admin/inventory/adjustments", async ({ body, ip }) => {
  const u = await requireSection("inventory");
  const d = z
    .object({
      productId: uuid,
      storeId: uuid,
      type: z.enum(["purchase_in", "adjust_add", "adjust_reduce", "damaged", "returned"]),
      quantity: z.number().int().min(1).max(100000),
      note: z.string().max(300).optional(),
    })
    .parse(body);
  const delta = ["purchase_in", "adjust_add", "returned"].includes(d.type) ? d.quantity : -d.quantity;
  await db.transaction((tx) =>
    adjustStock(tx, { productId: d.productId, storeId: d.storeId, delta, type: d.type, note: d.note, userId: u.id }),
  );
  await logAction(u.id, `inventory.${d.type}`, "product", d.productId, ip);
  return { ok: true };
});

on("POST", "admin/inventory/transfers", async ({ body, ip }) => {
  const u = await requireSection("inventory");
  const d = z
    .object({
      from: uuid,
      to: uuid,
      items: z.array(z.object({ productId: uuid, quantity: z.number().int().min(1) })).min(1),
    })
    .parse(body);
  const t = await transferStock({ ...d, userId: u.id });
  await logAction(u.id, "inventory.transfer", "transfer", t.id, ip);
  return { id: t.id };
});

on("PATCH", "admin/inventory/threshold", async ({ body }) => {
  await requireSection("inventory");
  const d = z
    .object({
      productId: uuid,
      storeId: uuid.optional(),
      threshold: z.number().int().min(0).max(10000),
    })
    .parse(body);
  if (d.storeId) {
    await db
      .update(S.inventory)
      .set({ lowStockThreshold: d.threshold, updatedAt: new Date() })
      .where(and(eq(S.inventory.productId, d.productId), eq(S.inventory.storeId, d.storeId)));
  } else {
    await db
      .update(S.inventory)
      .set({ lowStockThreshold: d.threshold, updatedAt: new Date() })
      .where(eq(S.inventory.productId, d.productId));
  }
  return { ok: true };
});

on("POST", "admin/suppliers", async ({ body }) => {
  await requireSection("inventory");
  const d = z
    .object({
      supplierName: z.string().trim().min(2).max(160),
      contactPerson: z.string().max(160).optional(),
      email: z.string().email().optional().or(z.literal("")),
      phone: z.string().max(40).optional(),
      address: z.string().max(500).optional(),
    })
    .parse(body);
  const [s] = await db.insert(S.suppliers).values(d).returning();
  return s;
});

on("PATCH", "admin/stores/:id", async ({ p, body }) => {
  await requireSection("inventory");
  const d = z
    .object({
      name: z.string().min(2).max(120),
      address: z.string().max(500),
      phone: z.string().max(40),
      openingHours: z.string().max(300),
      status: z.enum(["active", "inactive"]),
    })
    .parse(body);
  await db.update(S.stores).set(d).where(eq(S.stores.id, uuid.parse(p.id)));
  return { ok: true };
});

on("PATCH", "admin/quotations/:id", async ({ p, body, ip }) => {
  const u = await requireSection("quotations");
  const d = z
    .object({
      status: z.enum(["requested", "quoted", "sent", "approved", "rejected"]).optional(),
      notes: z.string().max(3000).optional(),
      validUntil: z.string().optional().nullable(),
      items: z
        .array(
          z.object({
            productId: uuid.optional().nullable(),
            description: z.string().min(2).max(400),
            quantity: z.number().int().min(1),
            unitPrice: z.number().min(0),
          }),
        )
        .optional(),
    })
    .parse(body);
  const s = await updateQuotation(uuid.parse(p.id), d);
  await logAction(u.id, `quotation.${s}`, "quotation", p.id, ip);
  return { status: s };
});

on("POST", "admin/quotations/:id/convert", async ({ p }) => {
  const u = await requireSection("quotations");
  const o = await convertQuotation(uuid.parse(p.id), u.id);
  return { orderNumber: o.orderNumber };
});

on("PATCH", "admin/warranty/:id", async ({ p, body, ip }) => {
  const u = await requireSection("warranty");
  const d = z
    .object({
      status: z.enum(WARRANTY_STATUSES),
      inspectionNotes: z.string().max(3000).optional(),
      resolutionNotes: z.string().max(3000).optional(),
    })
    .parse(body);
  const id = uuid.parse(p.id);
  const [c] = await db
    .update(S.warrantyClaims)
    .set({
      claimStatus: d.status,
      inspectionNotes: d.inspectionNotes,
      resolutionNotes: d.resolutionNotes,
      resolvedAt: d.status === "resolved" || d.status === "rejected" ? new Date() : null,
    })
    .where(eq(S.warrantyClaims.id, id))
    .returning();
  if (!c) throw new HttpError(404, "Claim not found");
  await db.insert(S.notifications).values({
    userId: c.userId,
    title: `Warranty claim ${c.claimNumber}`,
    message: `Status updated: ${d.status.replace(/_/g, " ")}`,
    notificationType: "warranty",
  });
  await logAction(u.id, `warranty.${d.status}`, "claim", id, ip);
  return { ok: true };
});

on("PATCH", "admin/support/:id", async ({ p, body }) => {
  await requireSection("support");
  const d = z.object({ status: z.enum(["open", "answered", "closed"]) }).parse(body);
  const updated = await db
    .update(S.supportTickets)
    .set(d)
    .where(eq(S.supportTickets.id, uuid.parse(p.id)))
    .returning({ id: S.supportTickets.id });
  if (!updated.length) throw new HttpError(404, "Ticket not found");
  return { ok: true };
});

on("GET", "admin/pos/products", async ({ url }) => {
  await requireSection("pos");
  const term = (url.searchParams.get("q") ?? "").trim();
  const store = uuid.parse(url.searchParams.get("store"));
  if (!term) return { items: [] };
  const like = `%${term.replace(/[%_]/g, "")}%`;
  return {
    items: await q(sql`
      select p.id, p.name, p.sku, p.barcode, p.selling_price::float as price,
        coalesce((select (quantity_on_hand - quantity_reserved) from inventory i where i.product_id=p.id and i.store_id=${store}::uuid),0)::int as stock
      from products p
      where p.deleted_at is null and (p.barcode=${term} or p.sku ilike ${like} or p.name ilike ${like})
      limit 12
    `),
  };
});

on("POST", "admin/pos/sales", async ({ body, ip }) => {
  const u = await requireSection("pos");
  const d = z
    .object({
      storeId: uuid,
      items: z.array(z.object({ productId: uuid, quantity: z.number().int().min(1).max(100) })).min(1),
      discount: z.number().min(0).default(0),
      paymentMethod: z.enum(["cash", "card", "bank_transfer", "qr"]),
      customerEmail: z.string().email().optional().or(z.literal("")),
    })
    .parse(body);
  const s = await createPosSale(u, d);
  await logAction(u.id, "pos.sale", "pos_sale", s.id, ip);
  return { id: s.id, receiptNumber: s.receiptNumber };
});

on("POST", "admin/pos/returns", async ({ body, ip }) => {
  const u = await requireSection("pos");
  const { receipt } = z.object({ receipt: z.string().min(4) }).parse(body);
  const s = await returnPosSale(u, receipt);
  await logAction(u.id, "pos.return", "pos_sale", s.id, ip);
  return { ok: true };
});

const couponInput = z.object({
  code: z.string().trim().toUpperCase().min(3).max(40),
  description: z.string().max(255).optional(),
  discountType: z.enum(["percent", "fixed"]),
  discountValue: money,
  minimumOrder: money.default(0),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  status: z.enum(["active", "inactive"]).default("active"),
});
on("POST", "admin/coupons", async ({ body }) => {
  await requireSection("promotions");
  const d = couponInput.parse(body);
  if (d.discountType === "percent" && d.discountValue > 100) {
    throw new HttpError(400, "Percentage discount cannot exceed 100%");
  }
  const [c] = await db
    .insert(S.coupons)
    .values({
      ...d,
      discountValue: String(d.discountValue),
      minimumOrder: String(d.minimumOrder),
      expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
    })
    .onConflictDoNothing()
    .returning();
  if (!c) throw new HttpError(409, "Coupon code already exists");
  return c;
});
on("PATCH", "admin/coupons/:id", async ({ p, body }) => {
  await requireSection("promotions");
  const d = z.object({ status: z.enum(["active", "inactive"]) }).parse(body);
  await db.update(S.coupons).set(d).where(eq(S.coupons.id, uuid.parse(p.id)));
  return { ok: true };
});

on("PUT", "admin/content/:key", async ({ p, body, ip }) => {
  const u = await requireSection("content");
  const { value } = z.object({ value: z.string().max(60000) }).parse(body);
  if (p.key.startsWith("json_")) {
    try {
      JSON.parse(value);
    } catch {
      throw new HttpError(400, "This field must contain valid JSON");
    }
  }
  await db
    .insert(S.siteContent)
    .values({ key: p.key.slice(0, 80), value })
    .onConflictDoUpdate({ target: S.siteContent.key, set: { value, updatedAt: new Date() } });
  await logAction(u.id, "content.update", "content", p.key, ip);
  return { ok: true };
});

on("POST", "admin/users", async ({ body, ip }) => {
  const u = await requireSection("staff");
  const d = z.object({ fullName: z.string().trim().min(2).max(160), email, phone: phone.optional(), password, role: z.enum(ROLE_NAMES) }).parse(body);
  const passwordHash = await hashPassword(d.password);
  const created = await db.transaction(async (tx) => {
    const [x] = await tx
      .insert(S.users)
      .values({ fullName: d.fullName, email: d.email, phone: d.phone, passwordHash, emailVerifiedAt: new Date() })
      .onConflictDoNothing()
      .returning();
    if (!x) throw new HttpError(409, "Email already registered");
    const [r] = await tx.select().from(S.roles).where(eq(S.roles.name, d.role));
    if (!r) throw new HttpError(400, "Role not found");
    await tx.insert(S.userRoles).values({ userId: x.id, roleId: r.id });
    return x;
  });
  await logAction(u.id, "user.create", "user", created.id, ip);
  return { id: created.id };
});

on("PATCH", "admin/users/:id", async ({ p, body, ip }) => {
  const actor = await requireSection("customers");
  const id = uuid.parse(p.id);
  const d = z.object({ accountStatus: z.enum(["active", "suspended"]).optional(), roles: z.array(z.enum(ROLE_NAMES)).min(1).optional() }).parse(body);

  await db.transaction(async (tx) => {
    if (d.roles) {
      if (!actor.roles.includes("administrator")) throw new HttpError(403, "Only administrators can change roles");
      if (id === actor.id && !d.roles.includes("administrator")) {
        throw new HttpError(400, "You cannot remove your own administrator role");
      }
      const rs = await tx.select().from(S.roles).where(inArray(S.roles.name, d.roles));
      if (!rs.length) throw new HttpError(400, "Invalid role selection");
      await tx.delete(S.userRoles).where(eq(S.userRoles.userId, id));
      for (const r of rs) await tx.insert(S.userRoles).values({ userId: id, roleId: r.id });
    }
    if (d.accountStatus) {
      if (id === actor.id) throw new HttpError(400, "You cannot suspend yourself");
      await tx.update(S.users).set({ accountStatus: d.accountStatus, updatedAt: new Date() }).where(eq(S.users.id, id));
    }
  });

  await logAction(actor.id, "user.update", "user", id, ip);
  return { ok: true };
});

on("GET", "admin/reports/:type", async ({ p, url }) => {
  await requireSection("reports");
  const rows = await runReport(p.type, url.searchParams.get("from"), url.searchParams.get("to"));
  if (url.searchParams.get("format") === "csv") {
    return new NextResponse("\ufeff" + toCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slugify(p.type)}-report.csv"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  return { rows };
});

/* Unused drizzle import guard */
void asc;

/* ───────────── DISPATCH ───────────── */
export async function handle(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  const segs = (await ctx.params).path ?? [];
  const method = req.method;
  try {
    if (method !== "GET") {
      const origin = req.headers.get("origin");
      if (origin) {
        if (origin === "null") throw new HttpError(403, "Cross-site request blocked");
        let originHost: string;
        try {
          originHost = new URL(origin).host;
        } catch {
          throw new HttpError(403, "Invalid Origin header");
        }
        const expectedHost = req.headers.get("x-forwarded-host")?.split(",")[0].trim() ?? req.headers.get("host");
        if (originHost !== expectedHost) throw new HttpError(403, "Cross-site request blocked");
      }
    }

    let match: { h: Handler; p: Record<string, string> } | null = null;
    let pathExists = false;
    for (const r of routes) {
      if (r.parts.length !== segs.length) continue;
      const p: Record<string, string> = {};
      let ok = true;
      r.parts.forEach((part, i) => {
        if (part.startsWith(":")) p[part.slice(1)] = decodeURIComponent(segs[i]);
        else if (part !== segs[i]) ok = false;
      });
      if (!ok) continue;
      pathExists = true;
      if (r.m === method) {
        match = { h: r.h, p };
        break;
      }
    }
    if (!match) throw new HttpError(pathExists ? 405 : 404, pathExists ? "Method not allowed" : "Not found");

    const ct = req.headers.get("content-type") ?? "";
    let body: unknown = null;
    let form: FormData | undefined;
    if (method !== "GET" && method !== "DELETE") {
      if (ct.includes("application/json")) {
        body = await req.json().catch(() => {
          throw new HttpError(400, "Invalid JSON");
        });
      } else if (ct.includes("multipart/form-data")) {
        form = await req.formData();
      } else if (ct.includes("application/x-www-form-urlencoded")) {
        body = Object.fromEntries(new URLSearchParams(await req.text()));
      }
    }
    const ip = getClientIp(req.headers);
    const out = await match.h({ req, p: match.p, body, form, url: new URL(req.url), ip });
    return out instanceof NextResponse
      ? out
      : NextResponse.json(out ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ZodError) {
      return NextResponse.json(
        {
          error: e.issues[0]?.message
            ? `${e.issues[0].path.join(".") || "input"}: ${e.issues[0].message}`
            : "Invalid input",
          issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
        { status: 400 },
      );
    }
    const pgCode =
      (e as { cause?: { code?: string }; code?: string })?.cause?.code ??
      (e as { code?: string })?.code;
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "A record with the same unique value already exists (e.g. SKU, barcode or email)" },
        { status: 409 },
      );
    }
    console.error("[api]", e instanceof Error ? e.message : "unknown error");
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
