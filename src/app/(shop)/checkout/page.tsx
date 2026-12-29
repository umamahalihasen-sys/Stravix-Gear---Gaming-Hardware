import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { addresses, stores } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getCartView } from "@/lib/commerce";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { CheckoutForm } from "@/components/shop-cart";

export const metadata = { title: "Checkout" };
export default async function CheckoutPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/checkout");
  const cart = await getCartView(s.id);
  if (!cart.items.length) redirect("/cart");
  const [addrs, st] = await Promise.all([
    db.select().from(addresses).where(eq(addresses.userId, s.id)),
    db.select().from(stores).where(eq(stores.storeType, "showroom")),
  ]);
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Cart", "/cart"], ["Checkout"]]} />
      <PageTitle title="Checkout" sub="Confirm your contact details, delivery method and payment option." />
      <CheckoutForm
        user={{ name: s.fullName, email: s.email, phone: s.phone ?? "" }}
        addresses={addrs.map((a) => ({
          id: a.id,
          recipientName: a.recipientName,
          addressLine1: a.addressLine1,
          city: a.city,
          district: a.district,
          postalCode: a.postalCode ?? "",
          phone: a.phone ?? "",
        }))}
        stores={st.filter((x) => x.status === "active").map((x) => ({ id: x.id, name: x.name, address: x.address ?? "" }))}
        cart={{
          items: cart.items.map((i) => ({
            productId: i.productId,
            productNameSnapshot: i.name,
            skuSnapshot: i.sku,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            lineTotal: i.lineTotal,
            image: i.image,
            slug: i.slug,
          })),
          subtotal: cart.subtotal,
          discount: cart.discount,
          coupon: cart.coupon,
          totalAmount: cart.total,
        }}
      />
    </div>
  );
}
