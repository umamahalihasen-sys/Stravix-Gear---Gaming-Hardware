import { Breadcrumbs, PageTitle } from "@/components/common";
import { CompareView } from "@/components/shop-cart";

export const metadata = { title: "Compare Products" };
export default function ComparePage() {
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Compare"]]} />
      <PageTitle title="Product Comparison" sub="Specifications side by side — differences are highlighted." />
      <CompareView />
    </div>
  );
}
