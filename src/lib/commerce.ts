import { and, eq, sql, inArray, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { db } from "@/db";
import * as S from "@/db/schema";
import { DELIVERY, type OrderStatus } from "./utils";
import { code, datedNumber } from "./ids";
import { HttpError } from "./auth";
import { q } from "./catalog";
import { sendEmail } from "./mailer";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type DB = typeof db | Tx;
const n = (v: unknown) => Number(v ?? 0);
const MAX_CART_QTY = 20;

/* ───────────── CART ───────────── */
const SID = "sg_cart";

export async function getCartId(userId: string | null, create = false) {
  const jar = await cookies();
  let sid = jar.get(SID)?.value;
  if (userId) {
    const [c] = await db.select().from(S.carts).where(eq(S.carts.userId, userId));
    if (c) return c.id;
    if (sid) {
      const [g] = await db.select().from(S.carts).where(and(eq(S.carts.sessionId, sid), isNull(S.carts.userId)));
      if (g) {
        await db.update(S.carts).set({ userId }).where(eq(S.carts.id, g.id));
        return g.id;
      }
    }
    if (!create) return null;
    const [nc] = await db.insert(S.carts).values({ userId }).returning();
    return nc.id;
  }
  if (sid) {
    const [c] = await db.select().from(S.carts).where(and(eq(S.carts.sessionId, sid), isNull(S.carts.userId)));
    if (c) return c.id;
  }
  if (!create) return null;
  sid = randomUUID();
  try {
    jar.set(SID, sid, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.COOKIE_SECURE === "true" || (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false"),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  } catch {
    /* read-only RSC context */
  }
  const [nc] = await db.insert(S.carts).values({ sessionId: sid }).returning();
  return nc.id;
}

/** Merge a guest cart into the user's cart on login while enforcing the MAX_CART_QTY (20) cap. */
export async function mergeGuestCart(userId: string) {
  const sid = (await cookies()).get(SID)?.value;
  if (!sid) return;
  await db.transaction(async (tx) => {
    const [g] = await tx.select().from(S.carts).where(and(eq(S.carts.sessionId, sid), isNull(S.carts.userId)));
    if (!g) return;
    const [u] = await tx.select().from(S.carts).where(eq(S.carts.userId, userId));
    if (!u) {
      await tx.update(S.carts).set({ userId }).where(eq(S.carts.id, g.id));
      // Ensure any oversized guest item is also capped.
      await tx.execute(sql`update cart_items set quantity = least(${MAX_CART_QTY}, greatest(1, quantity)) where cart_id = ${g.id}::uuid`);
      return;
    }
    const items = await tx.select().from(S.cartItems).where(eq(S.cartItems.cartId, g.id));
    for (const it of items) {
      const capped = Math.min(MAX_CART_QTY, Math.max(1, it.quantity));
      await tx
        .insert(S.cartItems)
        .values({ cartId: u.id, productId: it.productId, quantity: capped })
        .onConflictDoUpdate({
          target: [S.cartItems.cartId, S.cartItems.productId],
          set: { quantity: sql`least(${MAX_CART_QTY}, ${S.cartItems.quantity} + ${capped})` },
        });
    }
    if (!u.couponCode && g.couponCode) {
      await tx.update(S.carts).set({ couponCode: g.couponCode }).where(eq(S.carts.id, u.id));
    }
    await tx.delete(S.carts).where(eq(S.carts.id, g.id));
  });
}

export type Line = { productId: string; quantity: number; unitPriceOverride?: number };
export type PricedLine = {
  productId: string;
  name: string;
  slug: string;
  sku: string;
  image: string | null;
  brand: string | null;
  unitPrice: number;
  cost: number;
  quantity: number;
  lineTotal: number;
  stock: number;
  warrantyMonths: number;
  ok: boolean;
  issue?: string;
};

type PriceRow = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  cost: number;
  warranty_months: number;
  status: string;
  deleted_at: Date | null;
  image: string | null;
  brand: string | null;
  stock: number;
};

export async function priceLines(lines: Line[], d: DB = db): Promise<PricedLine[]> {
  if (!lines.length) return [];
  const ids = [...new Set(lines.map((l) => l.productId))];
  const rows = (
    await d.execute(sql`
      select
        p.id, p.name, p.slug, p.sku,
        p.selling_price::float as price,
        p.cost_price::float as cost,
        p.warranty_months, p.status, p.deleted_at,
        img.image_url as image,
        b.name as brand,
        coalesce(inv.stock, 0)::int as stock
      from products p
      left join brands b on b.id = p.brand_id
      left join (
        select distinct on (product_id) product_id, image_url
        from product_images
        where product_id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})
          and status = 'approved'
        order by product_id, display_order asc
      ) img on img.product_id = p.id
      left join (
        select i.product_id, sum(i.quantity_on_hand - i.quantity_reserved)::int as stock
        from inventory i
        join stores s on s.id = i.store_id and s.status = 'active'
        where i.product_id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})
        group by i.product_id
      ) inv on inv.product_id = p.id
      where p.id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})
    `)
  ).rows as PriceRow[];

  return lines.flatMap((l) => {
    const p = rows.find((r) => r.id === l.productId);
    if (!p) return [];
    const unavailable = p.status !== "published" || Boolean(p.deleted_at);
    const unitPrice = l.unitPriceOverride != null ? l.unitPriceOverride : n(p.price);
    const ok = !unavailable && p.stock >= l.quantity && l.quantity > 0;
    return [
      {
        productId: p.id,
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        image: p.image,
        brand: p.brand,
        unitPrice,
        cost: n(p.cost),
        quantity: l.quantity,
        lineTotal: unitPrice * l.quantity,
        stock: p.stock,
        warrantyMonths: p.warranty_months,
        ok,
        issue: unavailable
          ? "No longer available"
          : p.stock < l.quantity
            ? p.stock <= 0
              ? "Out of stock"
              : `Only ${p.stock} available`
            : undefined,
      },
    ];
  });
}

export async function evaluateCoupon(codeStr: string | null | undefined, subtotal: number, d: DB = db) {
  if (!codeStr) return { discount: 0 };
  const [c] = await d.select().from(S.coupons).where(eq(S.coupons.code, codeStr.toUpperCase()));
  const now = new Date();
  if (!c || c.status !== "active") return { discount: 0, error: "Invalid coupon code" };
  if (c.startDate && c.startDate > now) return { discount: 0, error: "This coupon is not active yet" };
  if (c.expiryDate && c.expiryDate < now) return { discount: 0, error: "This coupon has expired" };
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return { discount: 0, error: "Coupon usage limit reached" };
  if (subtotal < n(c.minimumOrder)) {
    return { discount: 0, error: `Minimum order of Rs. ${n(c.minimumOrder).toLocaleString()} required` };
  }
  const discount =
    c.discountType === "percent"
      ? Math.round(subtotal * n(c.discountValue)) / 100
      : Math.min(subtotal, n(c.discountValue));
  return { discount, code: c.code };
}

export const deliveryFee = (method: string, subtotal: number) =>
  method === "home_delivery" && subtotal > 0 && subtotal < DELIVERY.freeAbove ? DELIVERY.fee : 0;

export async function getCartView(userId: string | null) {
  const cartId = await getCartId(userId);
  if (!cartId) {
    return {
      cartId: null,
      items: [] as PricedLine[],
      subtotal: 0,
      discount: 0,
      delivery: 0,
      total: 0,
      coupon: null as string | null,
      couponError: undefined as string | undefined,
    };
  }
  const [cart] = await db.select().from(S.carts).where(eq(S.carts.id, cartId));
  if (!cart) {
    return {
      cartId: null,
      items: [] as PricedLine[],
      subtotal: 0,
      discount: 0,
      delivery: 0,
      total: 0,
      coupon: null as string | null,
      couponError: undefined as string | undefined,
    };
  }
  const raw = await db.select().from(S.cartItems).where(eq(S.cartItems.cartId, cartId));
  const items = await priceLines(raw.map((r) => ({ productId: r.productId, quantity: r.quantity })));
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const cp = await evaluateCoupon(cart.couponCode, subtotal);
  const delivery = deliveryFee("home_delivery", subtotal - cp.discount);
  return {
    cartId,
    items,
    subtotal,
    discount: cp.discount,
    delivery,
    total: subtotal - cp.discount + delivery,
    coupon: cp.error ? null : cart.couponCode,
    couponError: cp.error,
  };
}

/* ───────────── INVENTORY ───────────── */
export async function adjustStock(
  tx: DB,
  o: {
    productId: string;
    storeId: string;
    delta: number;
    type: string;
    note?: string;
    userId?: string | null;
    refType?: string;
    refId?: string;
  },
) {
  await tx.execute(
    sql`insert into inventory (product_id, store_id, quantity_on_hand) values (${o.productId}::uuid, ${o.storeId}::uuid, 0) on conflict (product_id, store_id) do nothing`,
  );
  const r = await tx.execute(
    sql`select id, quantity_on_hand, quantity_reserved from inventory where product_id=${o.productId}::uuid and store_id=${o.storeId}::uuid for update`,
  );
  const row = r.rows[0] as { quantity_on_hand: number; quantity_reserved: number };
  if (row.quantity_on_hand + o.delta < row.quantity_reserved) {
    throw new HttpError(409, "Stock cannot fall below the quantity reserved for orders");
  }
  await tx.execute(
    sql`update inventory set quantity_on_hand = quantity_on_hand + ${o.delta}, updated_at=now() where product_id=${o.productId}::uuid and store_id=${o.storeId}::uuid`,
  );
  await tx.insert(S.stockMovements).values({
    productId: o.productId,
    storeId: o.storeId,
    movementType: o.type,
    quantity: o.delta,
    note: o.note,
    performedBy: o.userId ?? null,
    referenceType: o.refType,
    referenceId: o.refId,
  });
}

export async function transferStock(o: { from: string; to: string; items: Line[]; userId: string }) {
  if (o.from === o.to) throw new HttpError(400, "Source and destination must differ");
  return db.transaction(async (tx) => {
    const [t] = await tx
      .insert(S.stockTransfers)
      .values({ sourceStoreId: o.from, destinationStoreId: o.to, createdBy: o.userId, status: "completed" })
      .returning();
    for (const it of [...o.items].sort((a, b) => a.productId.localeCompare(b.productId))) {
      await adjustStock(tx, {
        productId: it.productId,
        storeId: o.from,
        delta: -it.quantity,
        type: "transfer_out",
        userId: o.userId,
        refType: "transfer",
        refId: t.id,
      });
      await adjustStock(tx, {
        productId: it.productId,
        storeId: o.to,
        delta: it.quantity,
        type: "transfer_in",
        userId: o.userId,
        refType: "transfer",
        refId: t.id,
      });
      await tx.insert(S.stockTransferItems).values({ transferId: t.id, productId: it.productId, quantity: it.quantity });
    }
    return t;
  });
}

/* ───────────── ORDERS ───────────── */
export type PlaceOrderInput = {
  userId: string | null;
  name: string;
  email: string;
  phone: string;
  deliveryMethod: "home_delivery" | "store_pickup" | "click_collect";
  pickupStoreId?: string | null;
  address?: string;
  city?: string;
  district?: string;
  postalCode?: string;
  instructions?: string;
  paymentMethod: "card" | "bank_transfer" | "cod" | "local_wallet";
  couponCode?: string | null;
  lines?: Line[];
  fromCart?: boolean;
  idempotencyKey?: string | null;
  source?: string;
  quotationId?: string;
};

/**
 * Validates prices+stock server-side inside one transaction, optionally locking the user's cart
 * and honoring an idempotencyKey so simultaneous checkout requests can never create duplicate orders.
 */
export async function placeOrder(inp: PlaceOrderInput) {
  const pickup = inp.deliveryMethod !== "home_delivery";
  if (pickup && !inp.pickupStoreId) throw new HttpError(400, "Please choose a showroom for pickup");
  if (!pickup && (!inp.address || !inp.city || !inp.district)) throw new HttpError(400, "Delivery address is required");
  if (inp.paymentMethod === "cod" && pickup) throw new HttpError(400, "Cash on delivery is only available for home delivery");

  const idemKey = inp.idempotencyKey?.trim().slice(0, 120) || null;
  if (idemKey) {
    const [existing] = await db.select().from(S.orders).where(eq(S.orders.idempotencyKey, idemKey));
    if (existing) {
      if (existing.userId !== inp.userId) throw new HttpError(409, "Idempotency key already used");
      return existing;
    }
  }

  const order = await db.transaction(async (tx) => {
    // Re-check idempotency key inside transaction to guard against racing requests.
    if (idemKey) {
      const [existing] = await tx.select().from(S.orders).where(eq(S.orders.idempotencyKey, idemKey));
      if (existing) {
        if (existing.userId !== inp.userId) throw new HttpError(409, "Idempotency key already used");
        return existing;
      }
    }

    let cartId: string | null = null;
    let lines: Line[] = inp.lines ?? [];
    let couponCode: string | null | undefined = inp.couponCode;

    if (inp.fromCart) {
      if (!inp.userId) throw new HttpError(401, "Please sign in to place an order");
      // Lock the cart row so two simultaneous checkout clicks serialize cleanly.
      const lockedCart = await tx.execute(
        sql`select id, coupon_code from carts where user_id = ${inp.userId}::uuid for update`,
      );
      const cartRow = lockedCart.rows[0] as { id: string; coupon_code: string | null } | undefined;
      if (!cartRow) throw new HttpError(400, "Your cart is empty");
      cartId = cartRow.id;
      const rawItems = await tx.select().from(S.cartItems).where(eq(S.cartItems.cartId, cartId));
      if (!rawItems.length) throw new HttpError(400, "Your cart is empty");
      lines = rawItems.map((r) => ({ productId: r.productId, quantity: r.quantity }));
      couponCode = cartRow.coupon_code;
    }

    if (!lines.length) throw new HttpError(400, "Your cart is empty");

    // Aggregate quantities per productId when validating stock (while keeping per-line prices).
    const demandByProduct = new Map<string, number>();
    for (const l of lines) {
      demandByProduct.set(l.productId, (demandByProduct.get(l.productId) ?? 0) + l.quantity);
    }
    const ids = [...demandByProduct.keys()].sort();

    // Lock all inventory rows for these products in deterministic order (prevents overselling & deadlocks).
    const inv = (
      await tx.execute(sql`
        select i.id, i.product_id, i.store_id, i.quantity_on_hand, i.quantity_reserved, s.store_type
        from inventory i
        join stores s on s.id = i.store_id
        where i.product_id in (${sql.join(ids.map((x) => sql`${x}::uuid`), sql`, `)})
          and s.status = 'active'
        order by i.product_id, i.store_id
        for update of i
      `)
    ).rows as Array<{
      id: string;
      product_id: string;
      store_id: string;
      quantity_on_hand: number;
      quantity_reserved: number;
      store_type: string;
    }>;

    const priced = await priceLines(lines, tx);
    const bad = priced.find((p) => !p.ok);
    if (bad || priced.length !== lines.length) {
      throw new HttpError(409, bad ? `${bad.name}: ${bad.issue ?? "unavailable"}` : "Some products are no longer available");
    }

    const reservationPlans: Array<{ line: PricedLine; alloc: { storeId: string; qty: number }[] }> = [];
    for (const l of priced) {
      let need = l.quantity;
      const alloc: { storeId: string; qty: number }[] = [];
      const rows = inv
        .filter((r) => r.product_id === l.productId && (!pickup || r.store_id === inp.pickupStoreId))
        .sort((a, b) => (a.store_type === "warehouse" ? -1 : 1) - (b.store_type === "warehouse" ? -1 : 1));
      for (const r of rows) {
        const take = Math.min(need, r.quantity_on_hand - r.quantity_reserved);
        if (take > 0) {
          alloc.push({ storeId: r.store_id, qty: take });
          need -= take;
          r.quantity_reserved += take;
        }
        if (!need) break;
      }
      if (need > 0) {
        throw new HttpError(409, `${l.name}: insufficient stock${pickup ? " at the selected showroom" : ""}`);
      }
      reservationPlans.push({ line: l, alloc });
    }

    const subtotal = priced.reduce((s, l) => s + l.lineTotal, 0);
    const cp = inp.quotationId
      ? { discount: 0, code: undefined as string | undefined, error: undefined as string | undefined }
      : await evaluateCoupon(couponCode, subtotal, tx);
    if (cp.error && couponCode) throw new HttpError(400, cp.error);

    // Atomically claim coupon usage slot when usageLimit is set.
    if (cp.code) {
      const updated = await tx.execute(sql`
        update coupons
        set used_count = used_count + 1
        where code = ${cp.code}
          and (usage_limit is null or used_count < usage_limit)
        returning id
      `);
      if (!updated.rows.length) {
        throw new HttpError(409, "Coupon usage limit reached");
      }
    }

    const fee = deliveryFee(inp.deliveryMethod, subtotal - cp.discount);
    const total = subtotal - cp.discount + fee;
    const mins = DELIVERY.reservationMinutes[inp.paymentMethod] ?? 60;

    const [created] = await tx
      .insert(S.orders)
      .values({
        orderNumber: datedNumber("SG"),
        userId: inp.userId,
        orderSource: inp.source ?? "online",
        deliveryMethod: inp.deliveryMethod,
        pickupStoreId: pickup ? inp.pickupStoreId : null,
        pickupReference: pickup ? code("PU", 6) : null,
        customerName: inp.name,
        customerEmail: inp.email,
        customerPhone: inp.phone,
        shippingAddress: inp.address,
        shippingCity: inp.city,
        shippingDistrict: inp.district,
        shippingPostalCode: inp.postalCode,
        deliveryInstructions: inp.instructions,
        couponCode: cp.code ?? null,
        subtotal: String(subtotal),
        discountTotal: String(cp.discount),
        deliveryFee: String(fee),
        totalAmount: String(total),
        paymentMethod: inp.paymentMethod,
        paymentStatus: "pending",
        orderStatus: "pending",
        reservationExpiresAt: new Date(Date.now() + mins * 60000),
        quotationId: inp.quotationId,
        idempotencyKey: idemKey,
      })
      .returning();

    for (const { line, alloc } of reservationPlans) {
      await tx.insert(S.orderItems).values({
        orderId: created.id,
        productId: line.productId,
        productNameSnapshot: line.name,
        skuSnapshot: line.sku,
        unitPrice: String(line.unitPrice),
        costSnapshot: String(line.cost),
        quantity: line.quantity,
        warrantyMonthsSnapshot: line.warrantyMonths,
        lineTotal: String(line.lineTotal),
        reservations: alloc,
      });
      for (const a of alloc) {
        await tx.execute(
          sql`update inventory set quantity_reserved = quantity_reserved + ${a.qty}, updated_at=now() where product_id=${line.productId}::uuid and store_id=${a.storeId}::uuid`,
        );
        await tx.insert(S.stockMovements).values({
          productId: line.productId,
          storeId: a.storeId,
          movementType: "reserve",
          quantity: a.qty,
          referenceType: "order",
          referenceId: created.orderNumber,
          performedBy: inp.userId,
        });
      }
    }

    await tx.insert(S.orderStatusHistory).values({
      orderId: created.id,
      status: "pending",
      note: "Order placed",
      changedBy: inp.userId,
    });
    await tx.insert(S.payments).values({
      orderId: created.id,
      paymentMethod: inp.paymentMethod,
      amount: String(total),
      paymentStatus: "pending",
    });

    if (cartId) {
      await tx.delete(S.cartItems).where(eq(S.cartItems.cartId, cartId));
      await tx.update(S.carts).set({ couponCode: null, updatedAt: new Date() }).where(eq(S.carts.id, cartId));
    }

    await tx.insert(S.notifications).values([
      {
        userId: inp.userId,
        title: `Order ${created.orderNumber} received`,
        message: `We received your order totalling Rs. ${total.toLocaleString()}.`,
        notificationType: "order",
      },
      {
        userId: null,
        title: `New order ${created.orderNumber}`,
        message: `${inp.name} · Rs. ${total.toLocaleString()} · ${inp.paymentMethod}`,
        notificationType: "admin_order",
      },
    ]);

    return created;
  });

  void sendEmail({
    to: inp.email,
    subject: `Order confirmation — ${order.orderNumber}`,
    text: `Thank you for your order ${order.orderNumber}. Total: Rs. ${Number(order.totalAmount).toLocaleString()}.`,
  });

  return order;
}

async function releaseReservations(tx: DB, orderId: string, orderNumber: string) {
  const items = await tx.select().from(S.orderItems).where(eq(S.orderItems.orderId, orderId));
  for (const it of items) {
    for (const a of (it.reservations as { storeId: string; qty: number }[] | null) ?? []) {
      await tx.execute(
        sql`update inventory set quantity_reserved = greatest(0, quantity_reserved - ${a.qty}), updated_at=now() where product_id=${it.productId}::uuid and store_id=${a.storeId}::uuid`,
      );
      await tx.insert(S.stockMovements).values({
        productId: it.productId!,
        storeId: a.storeId,
        movementType: "release",
        quantity: a.qty,
        referenceType: "order",
        referenceId: orderNumber,
      });
    }
  }
}

async function fulfilReservations(tx: DB, orderId: string, orderNumber: string) {
  const items = await tx.select().from(S.orderItems).where(eq(S.orderItems.orderId, orderId));
  for (const it of items) {
    for (const a of (it.reservations as { storeId: string; qty: number }[] | null) ?? []) {
      await tx.execute(
        sql`update inventory set quantity_reserved = greatest(0, quantity_reserved - ${a.qty}), quantity_on_hand = greatest(0, quantity_on_hand - ${a.qty}), updated_at=now() where product_id=${it.productId}::uuid and store_id=${a.storeId}::uuid`,
      );
      await tx.insert(S.stockMovements).values({
        productId: it.productId!,
        storeId: a.storeId,
        movementType: "sale_online",
        quantity: -a.qty,
        referenceType: "order",
        referenceId: orderNumber,
      });
    }
    await tx.execute(sql`update products set sold_count = sold_count + ${it.quantity} where id=${it.productId}::uuid`);
  }
}

export async function setOrderStatus(
  orderId: string,
  status: OrderStatus,
  actorId: string | null,
  note?: string,
  tracking?: { courier?: string; trackingNumber?: string },
) {
  return db.transaction(async (tx) => {
    const r = await tx.execute(sql`select * from orders where id=${orderId}::uuid for update`);
    const o = r.rows[0] as
      | {
          id: string;
          order_number: string;
          order_status: string;
          stock_state: string;
          payment_status: string;
          payment_method: string;
          coupon_code: string | null;
          user_id: string | null;
        }
      | undefined;
    if (!o) throw new HttpError(404, "Order not found");
    if (["cancelled", "refunded"].includes(o.order_status)) {
      throw new HttpError(409, `Order is already ${o.order_status}`);
    }
    if (o.order_status === "delivered" && status !== "refunded") {
      throw new HttpError(409, "A delivered order can only be refunded");
    }

    let stockState = o.stock_state;
    if (status === "cancelled" || status === "refunded") {
      if (stockState === "reserved") {
        await releaseReservations(tx, orderId, o.order_number);
        stockState = "released";
      } else if (stockState === "fulfilled" && status === "refunded") {
        note = `${note ?? ""} (Goods already dispatched — restock manually via Inventory → Returned)`.trim();
      }
      // Restore coupon usage slot on cancellation of an order that consumed a coupon.
      if (status === "cancelled" && o.coupon_code) {
        await tx.execute(
          sql`update coupons set used_count = greatest(0, used_count - 1) where code = ${o.coupon_code}`,
        );
      }
    }

    if (["delivered", "shipped", "out_for_delivery"].includes(status) && stockState === "reserved") {
      await fulfilReservations(tx, orderId, o.order_number);
      stockState = "fulfilled";
    }

    const patch: Partial<typeof S.orders.$inferInsert> = {
      orderStatus: status,
      stockState,
      updatedAt: new Date(),
    };
    if (status === "refunded") patch.paymentStatus = "refunded";
    if (status === "cancelled" && o.payment_status === "pending") patch.paymentStatus = "failed";

    await tx.update(S.orders).set(patch).where(eq(S.orders.id, orderId));
    if (status === "refunded") {
      await tx.update(S.payments).set({ paymentStatus: "refunded" }).where(eq(S.payments.orderId, orderId));
    }
    if (status === "delivered" && o.payment_method === "cod") {
      await tx.update(S.orders).set({ paymentStatus: "paid" }).where(eq(S.orders.id, orderId));
      await tx.update(S.payments).set({ paymentStatus: "paid", paidAt: new Date() }).where(eq(S.payments.orderId, orderId));
    }

    await tx.insert(S.orderStatusHistory).values({ orderId, status, note, changedBy: actorId });

    if (tracking?.trackingNumber || tracking?.courier) {
      const [s] = await tx.select().from(S.shipments).where(eq(S.shipments.orderId, orderId));
      const vals = {
        courierName: tracking.courier,
        trackingNumber: tracking.trackingNumber,
        shippingStatus: status,
        shippedAt: status === "shipped" ? new Date() : undefined,
        deliveredAt: status === "delivered" ? new Date() : undefined,
      };
      if (s) await tx.update(S.shipments).set(vals).where(eq(S.shipments.id, s.id));
      else await tx.insert(S.shipments).values({ orderId, ...vals });
    }

    if (o.user_id) {
      await tx.insert(S.notifications).values({
        userId: o.user_id,
        title: `Order ${o.order_number} ${status.replace(/_/g, " ")}`,
        message: note ?? `Your order status is now ${status.replace(/_/g, " ")}.`,
        notificationType: "order",
      });
    }
    return status;
  });
}

export async function markPaymentPaid(orderId: string, actorId: string | null, ref?: string) {
  const order = await db.transaction(async (tx) => {
    const r = await tx.execute(sql`select * from orders where id=${orderId}::uuid for update`);
    const o = r.rows[0] as
      | {
          id: string;
          order_number: string;
          payment_status: string;
          order_status: string;
          user_id: string | null;
          customer_email: string;
        }
      | undefined;
    if (!o) throw new HttpError(404, "Order not found");
    if (o.payment_status === "paid") return o;
    if (o.order_status === "cancelled") {
      throw new HttpError(409, "Order was cancelled (reservation expired). Please contact support for a refund or re-order.");
    }
    await tx
      .update(S.orders)
      .set({
        paymentStatus: "paid",
        orderStatus: o.order_status === "pending" ? "confirmed" : o.order_status,
        reservationExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(S.orders.id, orderId));
    await tx
      .update(S.payments)
      .set({ paymentStatus: "paid", paidAt: new Date(), gatewayReference: ref })
      .where(eq(S.payments.orderId, orderId));
    if (o.order_status === "pending") {
      await tx.insert(S.orderStatusHistory).values({
        orderId,
        status: "confirmed",
        note: "Payment verified",
        changedBy: actorId,
      });
    }
    if (o.user_id) {
      await tx.insert(S.notifications).values({
        userId: o.user_id,
        title: "Payment received",
        message: `Payment for order ${o.order_number} was verified.`,
        notificationType: "payment",
      });
    }
    return o;
  });

  void sendEmail({
    to: order.customer_email,
    subject: `Payment receipt — ${order.order_number}`,
    text: `Your payment for order ${order.order_number} has been verified.`,
  });

  return order;
}

/** Releases inventory and coupon counts held by unpaid online/bank-transfer orders whose window has lapsed. */
export async function releaseExpiredReservations() {
  const expired = await db
    .select({ id: S.orders.id })
    .from(S.orders)
    .where(
      and(
        eq(S.orders.stockState, "reserved"),
        eq(S.orders.orderStatus, "pending"),
        inArray(S.orders.paymentStatus, ["pending", "failed"]),
        sql`${S.orders.reservationExpiresAt} < now()`,
      ),
    );
  const failures: string[] = [];
  for (const e of expired) {
    try {
      await setOrderStatus(e.id, "cancelled", null, "Reservation expired — payment not received in time");
    } catch (error) {
      failures.push(e.id);
      console.error("[reservation-release]", e.id, error instanceof Error ? error.message : "unknown error");
    }
  }
  return { released: expired.length - failures.length, failed: failures.length, failedOrderIds: failures };
}

export async function getOrderDetail(where: { id?: string; orderNumber?: string }) {
  const [o] = await q<Record<string, unknown>>(
    sql`select o.*, s.name as pickup_store_name, s.address as pickup_store_address from orders o left join stores s on s.id=o.pickup_store_id where ${where.id ? sql`o.id=${where.id}::uuid` : sql`o.order_number=${where.orderNumber}`}`,
  );
  if (!o) return null;
  const orderId = String(o.id);
  const [items, history, shipment, payment] = await Promise.all([
    q<Record<string, unknown>>(sql`
      select oi.*,
        (select image_url from product_images pi where pi.product_id=oi.product_id and pi.status='approved' order by pi.display_order limit 1) as image,
        (select slug from products p where p.id=oi.product_id) as slug
      from order_items oi where oi.order_id=${orderId}::uuid
    `),
    q<Record<string, unknown>>(
      sql`select h.status, h.note, h.created_at from order_status_history h where h.order_id=${orderId}::uuid order by h.created_at`,
    ),
    q<Record<string, unknown>>(sql`select * from shipments where order_id=${orderId}::uuid limit 1`),
    q<Record<string, unknown>>(
      sql`select * from payments where order_id=${orderId}::uuid order by created_at desc limit 1`,
    ),
  ]);
  return { order: o, items, history, shipment: shipment[0] ?? null, payment: payment[0] ?? null };
}
