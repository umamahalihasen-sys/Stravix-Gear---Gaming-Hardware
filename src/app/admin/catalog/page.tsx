import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { PageTitle } from "@/components/common";
import { CategoryForm, BrandForm } from "@/components/admin";
import { ApiButton } from "@/components/client";

export const metadata = { title: "Categories & Brands" };
type Cat = {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  n: number;
};

function CategoryRow({
  c,
  sub,
  opts,
}: {
  c: Cat;
  sub?: boolean;
  opts: { id: string; name: string; parent_id: string | null }[];
}) {
  return (
    <tr>
      <td className={`td ${sub ? "pl-8 text-mute" : "font-medium"}`}>
        {sub && "↳ "}
        {c.name}
      </td>
      <td className="td mono text-xs">{c.slug}</td>
      <td className="td text-right mono">{c.n}</td>
      <td className="td text-right whitespace-nowrap">
        <CategoryForm
          cats={opts}
          edit={{
            id: c.id,
            name: c.name,
            parentId: c.parent_id ?? "",
            description: c.description ?? "",
            imageUrl: c.image_url ?? "",
            displayOrder: c.display_order,
          }}
        />{" "}
        <ApiButton className="btn btn-danger btn-sm" path={`admin/categories/${c.id}`} method="DELETE" confirm={`Delete category "${c.name}"?`}>
          Delete
        </ApiButton>
      </td>
    </tr>
  );
}

export default async function CatalogPage() {
  await guard("catalog");
  const [cats, brands] = await Promise.all([
    q<Cat>(sql`select c.*, (select count(*)::int from products p where p.category_id=c.id and p.deleted_at is null) as n from categories c order by display_order, name`),
    q<{ id: string; name: string; logo_url: string | null; description: string | null; n: number }>(
      sql`select b.*, (select count(*)::int from products p where p.brand_id=b.id and p.deleted_at is null) as n from brands b order by name`,
    ),
  ]);
  const top = cats.filter((c) => !c.parent_id);
  const opts = cats.map((c) => ({ id: c.id, name: c.name, parent_id: c.parent_id }));
  return (
    <div className="grid grid-cols-1 gap-8 [&>*]:min-w-0">
      <section>
        <PageTitle title="Categories" sub="Hierarchical categories and subcategories" right={<CategoryForm cats={opts} />} />
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Name</th>
                <th className="th">Slug</th>
                <th className="th text-right">Products</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody>
              {top.flatMap((c) => [
                <CategoryRow key={c.id} c={c} opts={opts} />,
                ...cats.filter((k) => k.parent_id === c.id).map((k) => <CategoryRow key={k.id} c={k} sub opts={opts} />),
              ])}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <PageTitle title="Brands" right={<BrandForm />} />
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Brand</th>
                <th className="th">Description</th>
                <th className="th text-right">Products</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody>
              {brands.map((b) => (
                <tr key={b.id}>
                  <td className="td font-medium">{b.name}</td>
                  <td className="td text-xs text-mute max-w-sm truncate">{b.description}</td>
                  <td className="td text-right mono">{b.n}</td>
                  <td className="td text-right">
                    <BrandForm edit={{ id: b.id, name: b.name, logoUrl: b.logo_url ?? "", description: b.description ?? "" }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
