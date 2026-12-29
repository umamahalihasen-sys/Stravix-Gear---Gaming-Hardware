import { getSession } from "@/lib/auth";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { CartView } from "@/components/shop-cart";

export const metadata = { title: "Shopping Cart" };
export default async function CartPage() {
  const s = await getSession();
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Cart"]]} />
      <PageTitle title="Shopping Cart" />
      <CartView signedIn={!!s} />
    </div>
  );
}
