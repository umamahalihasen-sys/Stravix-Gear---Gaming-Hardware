import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { isSandbox } from "@/lib/payments";
import { SandboxPay } from "@/components/shop-cart";

export const metadata = { title: "Secure Payment" };
export default async function PayPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const s = await getSession();
  if (!s) redirect(`/login?next=/pay/${orderNumber}`);
  const [o] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber));
  if (!o || o.userId !== s.id || !isSandbox()) notFound();
  if (o.paymentStatus === "paid" || o.orderStatus === "cancelled") redirect(`/order-tracking?order=${o.orderNumber}`);
  return <div className="container-x py-14"><SandboxPay orderNumber={o.orderNumber} amount={Number(o.totalAmount)} /></div>;
}
