import { notFound } from "next/navigation";
import { getContent } from "@/lib/catalog";
import { Breadcrumbs, PageTitle } from "@/components/common";

const TITLES: Record<string, string> = { shipping: "Shipping & Delivery Policy", return: "Return Policy", refund: "Refund Policy", warranty: "Warranty Policy", privacy: "Privacy Policy", terms: "Terms & Conditions" };
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { return { title: TITLES[(await params).slug] ?? "Policy" }; }
export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!TITLES[slug]) notFound();
  const text = await getContent(`policy_${slug}`, "This policy is being updated.");
  return (
    <div className="container-x pb-14 max-w-3xl">
      <Breadcrumbs items={[["Policies"], [TITLES[slug]]]} /><PageTitle title={TITLES[slug]} />
      <article className="card p-6 text-sm text-mute leading-relaxed whitespace-pre-line">{text}</article>
    </div>
  );
}
