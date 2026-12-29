import { createHash, timingSafeEqual } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as S from "@/db/schema";
import { HttpError } from "./auth";
import { markPaymentPaid } from "./commerce";
import { getPayHereSecret } from "./secrets";

/**
 * Payment gateway adapter (PayHere-compatible). When PAYHERE_MERCHANT_ID is not configured the platform
 * runs in SANDBOX mode: a built-in gateway simulator produces signed notifications that pass through the
 * exact same signature-verification + idempotency pipeline as the live gateway.
 * A success redirect is never trusted — only a verified notification marks an order as paid.
 */
const md5 = (s: string) => createHash("md5").update(s).digest("hex");

export const getMerchantId = () => process.env.PAYHERE_MERCHANT_ID?.trim() || "SANDBOX_MERCHANT";
export const isSandbox = () => !process.env.PAYHERE_MERCHANT_ID?.trim();

function safeHexEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a.toUpperCase(), "utf8");
  const bb = Buffer.from(b.toUpperCase(), "utf8");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

const toCents = (v: string | number | null | undefined) => {
  const num = Number(v);
  return Number.isFinite(num) ? Math.round(num * 100) : NaN;
};

export function signNotification(p: {
  merchant_id: string;
  order_id: string;
  payhere_amount: string;
  payhere_currency: string;
  status_code: string;
}) {
  const secret = getPayHereSecret();
  return md5(
    p.merchant_id + p.order_id + p.payhere_amount + p.payhere_currency + p.status_code + md5(secret).toUpperCase(),
  ).toUpperCase();
}

export function checkoutHash(orderId: string, amount: string, currency = "LKR") {
  const secret = getPayHereSecret();
  return md5(getMerchantId() + orderId + amount + currency + md5(secret).toUpperCase()).toUpperCase();
}

export async function processWebhook(p: Record<string, string>) {
  const merchantId = getMerchantId();
  const orderNumber = (p.order_id ?? "").trim();
  const paymentId = (p.payment_id ?? "na").trim();
  const statusCode = (p.status_code ?? "").trim();
  const amountStr = (p.payhere_amount ?? "").trim();
  const currency = (p.payhere_currency ?? "").trim();
  const providedSig = (p.md5sig ?? "").trim();

  const expected = signNotification({
    merchant_id: p.merchant_id ?? "",
    order_id: orderNumber,
    payhere_amount: amountStr,
    payhere_currency: currency,
    status_code: statusCode,
  });

  const valid =
    Boolean(providedSig) &&
    safeHexEqual(providedSig, expected) &&
    p.merchant_id === merchantId;

  const [o] = orderNumber ? await db.select().from(S.orders).where(eq(S.orders.orderNumber, orderNumber)) : [];
  const [pay] = o ? await db.select().from(S.payments).where(eq(S.payments.orderId, o.id)) : [];

  // CRITICAL: Reject invalid signatures BEFORE inserting the canonical eventReference
  // so unauthenticated/malformed payloads can never poison or block legitimate gateway retries.
  if (!valid) {
    const invalidRef = `invalid:${orderNumber || "unknown"}:${createHash("sha256")
      .update(`${Date.now()}:${Math.random()}:${providedSig}:${paymentId}`)
      .digest("hex")
      .slice(0, 16)}`;
    await db
      .insert(S.paymentEvents)
      .values({
        paymentId: pay?.id ?? null,
        eventReference: invalidRef,
        eventType: `invalid_${statusCode || "unknown"}`,
        verificationStatus: "invalid",
        payload: { order_id: orderNumber, payment_id: paymentId, status_code: statusCode, payhere_currency: currency },
      })
      .onConflictDoNothing();
    throw new HttpError(400, "Invalid signature");
  }

  if (!o) throw new HttpError(404, "Unknown order");

  if (toCents(amountStr) !== toCents(o.totalAmount) || currency !== "LKR") {
    await db.update(S.payments).set({ paymentStatus: "failed", note: "Amount/currency mismatch" }).where(eq(S.payments.orderId, o.id));
    throw new HttpError(400, "Amount mismatch");
  }

  // Record verified event with canonical reference for idempotent replay handling.
  const ref = `${orderNumber}:${paymentId}:${statusCode}`;
  const ins = await db
    .insert(S.paymentEvents)
    .values({
      paymentId: pay?.id ?? null,
      eventReference: ref,
      eventType: `status_${statusCode}`,
      verificationStatus: "verified",
      payload: {
        order_id: orderNumber,
        payment_id: paymentId,
        status_code: statusCode,
        payhere_amount: amountStr,
        payhere_currency: currency,
      },
    })
    .onConflictDoNothing()
    .returning();

  if (!ins.length) return { duplicate: true };

  if (statusCode === "2") {
    await markPaymentPaid(o.id, null, paymentId);
  } else if (statusCode === "-1" || statusCode === "-2") {
    await db.update(S.orders).set({ paymentStatus: "failed", updatedAt: new Date() }).where(eq(S.orders.id, o.id));
    await db
      .update(S.payments)
      .set({ paymentStatus: "failed", gatewayReference: paymentId })
      .where(eq(S.payments.orderId, o.id));
  }
  return { ok: true };
}

export async function initializePayment(orderNumber: string, userId: string) {
  const [o] = await db.select().from(S.orders).where(eq(S.orders.orderNumber, orderNumber));
  if (!o || o.userId !== userId) throw new HttpError(404, "Order not found");
  if (o.paymentStatus === "paid") throw new HttpError(409, "Order is already paid");
  if (o.orderStatus === "cancelled") throw new HttpError(409, "Order was cancelled");
  const amount = Number(o.totalAmount).toFixed(2);
  if (isSandbox()) return { mode: "sandbox" as const, redirect: `/pay/${o.orderNumber}` };
  const appUrl = process.env.APP_URL ?? "";
  return {
    mode: "payhere" as const,
    action:
      process.env.PAYHERE_SANDBOX === "true"
        ? "https://sandbox.payhere.lk/pay/checkout"
        : "https://www.payhere.lk/pay/checkout",
    fields: {
      merchant_id: getMerchantId(),
      order_id: o.orderNumber,
      amount,
      currency: "LKR",
      hash: checkoutHash(o.orderNumber, amount),
      items: `Order ${o.orderNumber}`,
      first_name: o.customerName,
      last_name: "-",
      email: o.customerEmail,
      phone: o.customerPhone,
      address: o.shippingAddress ?? "Store pickup",
      city: o.shippingCity ?? "Colombo",
      country: "Sri Lanka",
      notify_url: `${appUrl}/api/v1/payments/webhook`,
      return_url: `${appUrl}/order-tracking?order=${o.orderNumber}`,
      cancel_url: `${appUrl}/checkout`,
    },
  };
}

/** Sandbox gateway simulator: builds + signs a notification and feeds it through the real webhook handler. */
export async function sandboxPay(orderNumber: string, userId: string, outcome: "success" | "failed") {
  if (!isSandbox()) throw new HttpError(404, "Not found");
  const [o] = await db.select().from(S.orders).where(eq(S.orders.orderNumber, orderNumber));
  if (!o || o.userId !== userId) throw new HttpError(404, "Order not found");
  const payload = {
    merchant_id: getMerchantId(),
    order_id: o.orderNumber,
    payment_id: `SBX${Date.now()}`,
    payhere_amount: Number(o.totalAmount).toFixed(2),
    payhere_currency: "LKR",
    status_code: outcome === "success" ? "2" : "-2",
  };
  return processWebhook({ ...payload, md5sig: signNotification(payload) });
}
