import { and, eq, sql } from "drizzle-orm";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { mkdir, writeFile, readFile } from "fs/promises";
import path from "path";
import { db } from "@/db";
import * as S from "@/db/schema";
import { HttpError } from "./auth";
import { adjustStock, placeOrder } from "./commerce";
import { code, datedNumber } from "./ids";
import { q } from "./catalog";
import { getFileSigningSecret } from "./secrets";
import { sendEmail } from "./mailer";

export const logAction = (
  userId: string | null,
  action: string,
  entityType?: string,
  entityId?: string,
  ip?: string,
) =>
  db
    .insert(S.adminActivityLogs)
    .values({ userId, action, entityType, entityId, ipAddress: ip })
    .catch((error) => {
      console.error("[activity-log]", action, error instanceof Error ? error.message : "unknown error");
    });

/* ───────────── Quotations ───────────── */
export async function createQuotation(
  user: { id: string } | null,
  i: {
    name: string;
    email: string;
    phone: string;
    business?: string;
    location?: string;
    requirements?: string;
    items: { productId?: string; description: string; quantity: number }[];
  },
) {
  return db.transaction(async (tx) => {
    const [qt] = await tx
      .insert(S.quotations)
      .values({
        quotationNumber: datedNumber("QT"),
        userId: user?.id,
        customerName: i.name,
        customerEmail: i.email,
        customerPhone: i.phone,
        businessName: i.business,
        deliveryLocation: i.location,
        requirements: i.requirements,
      })
      .returning();
    for (const it of i.items) {
      await tx.insert(S.quotationItems).values({
        quotationId: qt.id,
        productId: it.productId,
        description: it.description,
        quantity: it.quantity,
      });
    }
    await tx.insert(S.notifications).values({
      userId: null,
      title: `New quotation ${qt.quotationNumber}`,
      message: `${i.name}${i.business ? ` (${i.business})` : ""} requested a quotation`,
      notificationType: "admin_quotation",
    });
    return qt;
  });
}

export async function updateQuotation(
  id: string,
  i: {
    items?: { productId?: string | null; description: string; quantity: number; unitPrice: number }[];
    validUntil?: string | null;
    notes?: string;
    status?: string;
  },
) {
  const result = await db.transaction(async (tx) => {
    const [cur] = await tx.select().from(S.quotations).where(eq(S.quotations.id, id));
    if (!cur) throw new HttpError(404, "Quotation not found");
    if (cur.status === "converted") throw new HttpError(409, "Converted quotations cannot be modified");

    if (i.items) {
      await tx.delete(S.quotationItems).where(eq(S.quotationItems.quotationId, id));
      let sub = 0;
      for (const it of i.items) {
        const lt = it.unitPrice * it.quantity;
        sub += lt;
        await tx.insert(S.quotationItems).values({
          quotationId: id,
          productId: it.productId || null,
          description: it.description,
          quantity: it.quantity,
          unitPrice: String(it.unitPrice),
          lineTotal: String(lt),
        });
      }
      await tx.update(S.quotations).set({ subtotal: String(sub), totalAmount: String(sub) }).where(eq(S.quotations.id, id));
    }

    const status = i.status ?? (i.items && cur.status === "requested" ? "quoted" : cur.status);
    await tx
      .update(S.quotations)
      .set({
        status,
        notes: i.notes ?? cur.notes,
        validUntil: i.validUntil ? new Date(i.validUntil) : cur.validUntil,
        updatedAt: new Date(),
      })
      .where(eq(S.quotations.id, id));
    return { status, email: cur.customerEmail, number: cur.quotationNumber };
  });

  if (result.status === "sent") {
    void sendEmail({
      to: result.email,
      subject: `Quotation ${result.number} from Stravix Gear`,
      text: `Your quotation ${result.number} is ready. Sign in to your account to review and approve it.`,
    });
  }
  return result.status;
}

export async function convertQuotation(id: string, actorId: string) {
  const qt = await db.transaction(async (tx) => {
    const r = await tx.execute(sql`select * from quotations where id=${id}::uuid for update`);
    const row = r.rows[0] as
      | {
          id: string;
          customer_name: string;
          customer_email: string;
          customer_phone: string;
          delivery_location: string | null;
          status: string;
          user_id: string | null;
        }
      | undefined;
    if (!row) throw new HttpError(404, "Quotation not found");
    if (row.status === "converted") throw new HttpError(409, "Already converted");
    if (row.status === "converting") throw new HttpError(409, "Quotation conversion is already in progress");
    if (!["approved", "sent", "quoted"].includes(row.status)) {
      throw new HttpError(409, "Quotation must be quoted/approved first");
    }
    await tx.update(S.quotations).set({ status: "converting", updatedAt: new Date() }).where(eq(S.quotations.id, id));
    return row;
  });
  const items = await db.select().from(S.quotationItems).where(eq(S.quotationItems.quotationId, id));
  if (!items.length || items.some((i) => !i.productId)) {
    await db.update(S.quotations).set({ status: "quoted", updatedAt: new Date() }).where(eq(S.quotations.id, id));
    throw new HttpError(400, "All quotation lines must be linked to catalogue products to convert");
  }

  let order;
  try {
    // Pass per-line unitPriceOverride so duplicate SKUs retain each line's own negotiated price.
    order = await placeOrder({
      userId: qt.user_id,
      name: qt.customer_name,
      email: qt.customer_email,
      phone: qt.customer_phone,
      deliveryMethod: "home_delivery",
      address: qt.delivery_location ?? "To be confirmed",
      city: "To be confirmed",
      district: "Colombo",
      paymentMethod: "bank_transfer",
      lines: items.map((i) => ({
        productId: i.productId!,
        quantity: i.quantity,
        unitPriceOverride: Number(i.unitPrice),
      })),
      source: "quotation",
      quotationId: id,
      idempotencyKey: `quotation:${id}`,
    });

    await db
      .update(S.quotations)
      .set({ status: "converted", convertedOrderId: order.id, updatedAt: new Date() })
      .where(eq(S.quotations.id, id));
  } catch (error) {
    await db
      .update(S.quotations)
      .set({ status: qt.status, updatedAt: new Date() })
      .where(and(eq(S.quotations.id, id), eq(S.quotations.status, "converting")));
    throw error;
  }
  await logAction(actorId, "quotation.convert", "quotation", id);
  return order;
}

/* ───────────── Warranty ───────────── */
const UP = path.join(process.cwd(), ".private-uploads");
const TYPES: Record<string, { ext: string; magic: number[] }> = {
  "image/jpeg": { ext: ".jpg", magic: [0xff, 0xd8, 0xff] },
  "image/png": { ext: ".png", magic: [0x89, 0x50, 0x4e, 0x47] },
  "image/webp": { ext: ".webp", magic: [0x52, 0x49, 0x46, 0x46] },
  "application/pdf": { ext: ".pdf", magic: [0x25, 0x50, 0x44, 0x46] },
};

export async function savePrivateFile(file: File) {
  const t = TYPES[file.type];
  if (!t) throw new HttpError(400, "Only JPG, PNG, WebP or PDF files are allowed");
  if (file.size > 5 * 1024 * 1024) throw new HttpError(400, "Files must be under 5 MB");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!t.magic.every((b, i) => buf[i] === b)) throw new HttpError(400, "File content does not match its type");
  await mkdir(UP, { recursive: true });
  const name = randomBytes(16).toString("hex") + t.ext;
  await writeFile(path.join(UP, name), buf);
  return { name, type: file.type };
}

export function signFile(name: string, ttlSec = 900) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const sig = createHmac("sha256", getFileSigningSecret()).update(`${name}.${exp}`).digest("hex");
  return `/api/v1/files/${name}?exp=${exp}&sig=${sig}`;
}

export async function readSignedFile(name: string, exp: string, sig: string) {
  if (!/^[a-f0-9]{32}\.(jpg|png|webp|pdf)$/.test(name)) throw new HttpError(404, "Not found");
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Date.now() / 1000) {
    throw new HttpError(403, "Link expired or invalid");
  }
  const good = createHmac("sha256", getFileSigningSecret()).update(`${name}.${exp}`).digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(good, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new HttpError(403, "Link expired or invalid");
  }
  return readFile(path.join(UP, name));
}

export async function createClaim(
  userId: string,
  i: { orderItemId: string; serial: string; issue: string; files: File[] },
) {
  const [row] = await q<{
    id: string;
    created_at: Date;
    months: number;
    order_status: string;
    user_id: string;
    name: string;
  }>(
    sql`select oi.id, o.created_at, oi.warranty_months_snapshot as months, o.order_status, o.user_id, oi.product_name_snapshot as name from order_items oi join orders o on o.id=oi.order_id where oi.id=${i.orderItemId}::uuid`,
  );
  if (!row || row.user_id !== userId) throw new HttpError(404, "Order item not found");
  if (["cancelled", "refunded", "pending"].includes(row.order_status)) {
    throw new HttpError(400, "This order is not eligible for warranty claims");
  }
  const expiry = new Date(row.created_at);
  expiry.setMonth(expiry.getMonth() + row.months);
  if (expiry < new Date()) throw new HttpError(400, `Warranty for this product expired on ${expiry.toDateString()}`);
  const saved = [];
  for (const f of i.files.slice(0, 5)) saved.push(await savePrivateFile(f));
  const [c] = await db
    .insert(S.warrantyClaims)
    .values({
      claimNumber: datedNumber("WC"),
      orderItemId: i.orderItemId,
      userId,
      serialNumber: i.serial,
      issueDescription: i.issue,
    })
    .returning();
  for (const s of saved) {
    await db
      .insert(S.warrantyClaimAttachments)
      .values({ warrantyClaimId: c.id, fileUrl: s.name, fileType: s.type });
  }
  await db.insert(S.notifications).values({
    userId: null,
    title: `Warranty claim ${c.claimNumber}`,
    message: `${row.name} — ${i.issue.slice(0, 80)}`,
    notificationType: "admin_warranty",
  });
  return c;
}

/* ───────────── POS ───────────── */
export async function createPosSale(
  actor: { id: string; roles: string[] },
  i: {
    storeId: string;
    items: { productId: string; quantity: number }[];
    discount: number;
    paymentMethod: string;
    customerEmail?: string;
  },
) {
  if (!i.items.length) throw new HttpError(400, "Add items to the sale");
  return db.transaction(async (tx) => {
    const ids = [...new Set(i.items.map((x) => x.productId))].sort();
    const prod = (
      await tx.execute(sql`
        select id, selling_price::float as price, cost_price::float as cost
        from products
        where id in (${sql.join(ids.map((x) => sql`${x}::uuid`), sql`, `)}) and deleted_at is null
      `)
    ).rows as { id: string; price: number; cost: number }[];

    let subtotal = 0;
    const lines = i.items.map((it) => {
      const p = prod.find((x) => x.id === it.productId);
      if (!p) throw new HttpError(404, "Product not found");
      subtotal += p.price * it.quantity;
      return { ...it, price: p.price, cost: p.cost };
    });

    const maxPct = actor.roles.some((r) => ["administrator", "sales_manager"].includes(r)) ? 100 : 5;
    if (i.discount < 0 || i.discount > (subtotal * maxPct) / 100) {
      throw new HttpError(403, `Discount exceeds your authorised limit (${maxPct}% of the sale)`);
    }

    let customerId: string | null = null;
    if (i.customerEmail) {
      customerId =
        (await tx.select().from(S.users).where(eq(S.users.email, i.customerEmail.toLowerCase())))[0]?.id ?? null;
    }

    const [sale] = await tx
      .insert(S.posSales)
      .values({
        receiptNumber: datedNumber("RC"),
        storeId: i.storeId,
        cashierId: actor.id,
        customerId,
        subtotal: String(subtotal),
        discountTotal: String(i.discount),
        totalAmount: String(subtotal - i.discount),
        paymentMethod: i.paymentMethod,
      })
      .returning();

    for (const l of lines.sort((a, b) => a.productId.localeCompare(b.productId))) {
      await adjustStock(tx, {
        productId: l.productId,
        storeId: i.storeId,
        delta: -l.quantity,
        type: "sale_pos",
        userId: actor.id,
        refType: "pos_sale",
        refId: sale.receiptNumber,
      });
      await tx.insert(S.posSaleItems).values({
        posSaleId: sale.id,
        productId: l.productId,
        quantity: l.quantity,
        unitPrice: String(l.price),
        costSnapshot: String(l.cost),
        lineTotal: String(l.price * l.quantity),
      });
      await tx.execute(sql`update products set sold_count = sold_count + ${l.quantity} where id=${l.productId}::uuid`);
    }
    return sale;
  });
}

export async function returnPosSale(actor: { id: string }, receipt: string) {
  return db.transaction(async (tx) => {
    const [sale] = await tx
      .select()
      .from(S.posSales)
      .where(eq(S.posSales.receiptNumber, receipt.trim().toUpperCase()));
    if (!sale) throw new HttpError(404, "Receipt not found");
    if (sale.saleStatus === "returned") throw new HttpError(409, "Sale already returned");
    const items = await tx.select().from(S.posSaleItems).where(eq(S.posSaleItems.posSaleId, sale.id));
    for (const it of items) {
      await adjustStock(tx, {
        productId: it.productId,
        storeId: sale.storeId,
        delta: it.quantity,
        type: "return_pos",
        userId: actor.id,
        refType: "pos_sale",
        refId: sale.receiptNumber,
      });
      await tx.execute(
        sql`update products set sold_count = greatest(0, sold_count - ${it.quantity}) where id=${it.productId}::uuid`,
      );
    }
    await tx.update(S.posSales).set({ saleStatus: "returned" }).where(and(eq(S.posSales.id, sale.id)));
    return sale;
  });
}

export { code };
