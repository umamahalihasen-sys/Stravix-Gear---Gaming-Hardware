import { Store, ShieldCheck, BadgeCheck } from "lucide-react";
import { getContent } from "@/lib/catalog";
import { COMPANY } from "@/lib/utils";
import { Breadcrumbs, PageTitle } from "@/components/common";

export const metadata = { title: "About Us" };

function InfoBlock({ title, content }: { title: string; content: string }) {
  return (
    <section className="card p-6">
      <h2 className="text-lg font-semibold text-accent">{title}</h2>
      <p className="text-mute text-sm mt-2 leading-relaxed">{content}</p>
    </section>
  );
}

const HIGHLIGHTS = [
  { Icon: Store, title: "Physical showroom", text: `${COMPANY.address}. ${COMPANY.hours}` },
  { Icon: BadgeCheck, title: "Product authenticity", text: "Every item is sourced from authorised distributors and ships with its genuine warranty." },
  { Icon: ShieldCheck, title: "Warranty & support", text: "Claims are tracked online, and our technicians help with builds, upgrades and troubleshooting." },
];

export default async function AboutPage() {
  const [story, mission, vision, values] = await Promise.all(
    ["about_story", "about_mission", "about_vision", "about_values"].map((k) => getContent(k)),
  );
  return (
    <div className="container-x pb-14 max-w-5xl">
      <Breadcrumbs items={[["About us"]]} />
      <PageTitle title="About Stravix Gear" sub="Sri Lanka's hybrid gaming hardware store — online and in person." />
      <div className="grid md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <InfoBlock title="Our story" content={story} />
        </div>
        <InfoBlock title="Mission" content={mission} />
        <InfoBlock title="Vision" content={vision} />
        <div className="md:col-span-2">
          <InfoBlock title="Business values" content={values} />
        </div>
      </div>
      <div className="grid sm:grid-cols-3 gap-4 mt-6">
        {HIGHLIGHTS.map(({ Icon, title, text }) => (
          <div key={title} className="card p-5">
            <Icon className="text-accent" size={22} />
            <h3 className="font-semibold mt-3">{title}</h3>
            <p className="text-sm text-mute mt-1">{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
