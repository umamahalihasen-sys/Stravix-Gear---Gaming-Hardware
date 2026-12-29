import Link from "next/link";
import { getBrands } from "@/lib/catalog";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { SafeImage } from "@/components/client";

export const metadata = { title: "Brands" };

export default async function BrandsPage() {
  const brands = (await getBrands()).filter((b) => b.product_count > 0);
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Brands"]]} />
      <PageTitle title="Our Brands" sub="Authorised products from the world's leading hardware makers" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {brands.map((b) => (
          <Link key={b.id} href={`/products?brand=${b.slug}`} className="card card-hover p-5 text-center grid gap-2 place-items-center">
            {b.logo_url ? (
              <div className="relative h-10 w-10">
                <SafeImage
                  src={b.logo_url}
                  alt={b.name}
                  className="object-contain"
                  sizes="40px"
                  fallback={<span className="font-display text-base font-bold">{b.name}</span>}
                />
              </div>
            ) : null}
            <span className="font-display text-sm font-bold text-ink">{b.name}</span>
            <span className="text-xs text-mute mono">{b.product_count} products</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
