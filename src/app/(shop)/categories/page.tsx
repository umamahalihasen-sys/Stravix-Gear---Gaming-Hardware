import Link from "next/link";
import { getCategoryTree } from "@/lib/catalog";
import { Breadcrumbs, PageTitle, CategoryIcon } from "@/components/common";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const cats = await getCategoryTree();
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Categories"]]} />
      <PageTitle title="Shop by Category" sub="Browse our full hardware catalogue" />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cats.map((c) => (
          <section key={c.id} className="card p-5">
            <Link href={`/products?category=${c.slug}`} className="flex items-center gap-3 group">
              <span className="grid place-items-center w-12 h-12 rounded-xl bg-accent/10 text-accent">
                <CategoryIcon slug={c.slug} size={24} strokeWidth={1.5} />
              </span>
              <div>
                <h2 className="font-semibold group-hover:text-accent">{c.name}</h2>
                <p className="text-xs text-mute mono">{c.product_count} products</p>
              </div>
            </Link>
            <ul className="mt-4 flex flex-wrap gap-2">
              {c.children.map((k) => (
                <li key={k.id}>
                  <Link href={`/products?category=${k.slug}`} className="badge hover:border-accent hover:text-accent transition">
                    {k.name} <span className="text-mute">{k.product_count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
