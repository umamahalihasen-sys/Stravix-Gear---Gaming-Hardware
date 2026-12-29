import { guard } from "@/lib/admin-guard";
import { PageTitle } from "@/components/common";
import { ImageManager } from "@/components/image-manager";

export const metadata = { title: "Product Image Manager" };

export default async function AdminImagesPage() {
  await guard("products");
  return (
    <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
      <PageTitle
        title="Product Image Manager"
        sub="Find, verify and approve exact-model product images. Only approved images appear on the storefront."
      />
      <ImageManager />
    </div>
  );
}
