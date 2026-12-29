import { guard } from "@/lib/admin-guard";
import { getContent } from "@/lib/catalog";
import { PageTitle } from "@/components/common";
import { ContentEditor } from "@/components/admin";

export const metadata = { title: "Website content" };
const FIELDS: [string, string, number][] = [
  ["json_announcements", "Announcement bar messages (JSON array of strings)", 5], ["json_faq", "FAQ (JSON array of {q, a})", 10],
  ["about_story", "About Us — story", 4], ["about_mission", "About Us — mission", 3], ["about_vision", "About Us — vision", 2], ["about_values", "About Us — values", 2],
  ["policy_shipping", "Shipping / delivery policy", 6], ["policy_return", "Return policy", 6], ["policy_refund", "Refund policy", 4], ["policy_warranty", "Warranty policy", 6], ["policy_privacy", "Privacy policy", 6], ["policy_terms", "Terms & conditions", 6],
];
export default async function ContentPage() {
  await guard("content");
  const vals = await Promise.all(FIELDS.map(([k]) => getContent(k)));
  return (
    <div className="max-w-4xl"><PageTitle title="Website content" sub="Edit announcement bar, FAQ, About Us and policies. Featured products and homepage sections are controlled from each product (Featured, discount) and the catalogue." />
      <div className="grid gap-4">{FIELDS.map(([k, t, r], i) => <ContentEditor key={k} k={k} title={t} value={vals[i]} rows={r} />)}</div></div>
  );
}
