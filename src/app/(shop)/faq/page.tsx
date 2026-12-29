import { getContentJson } from "@/lib/catalog";
import { Breadcrumbs, PageTitle } from "@/components/common";

export const metadata = { title: "FAQ" };
export default async function FaqPage() {
  const faq = await getContentJson<{ q: string; a: string }[]>("json_faq", []);
  return (
    <div className="container-x pb-14 max-w-3xl">
      <Breadcrumbs items={[["FAQ"]]} /><PageTitle title="Frequently Asked Questions" />
      <div className="grid gap-2">{faq.map((f) => <details key={f.q} className="card p-4 group"><summary className="cursor-pointer font-medium list-none flex justify-between">{f.q}<span className="text-accent group-open:rotate-45 transition">+</span></summary><p className="text-sm text-mute mt-3 leading-relaxed">{f.a}</p></details>)}</div>
    </div>
  );
}
