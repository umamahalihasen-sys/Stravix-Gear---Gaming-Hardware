import { db } from "@/db";
import { stores } from "@/db/schema";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { MapPin, Clock, Phone } from "lucide-react";

export const metadata = { title: "Store Location" };
export default async function StorePage() {
  const list = await db.select().from(stores);
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Store location"]]} /><PageTitle title="Visit Our Showroom" sub="Live shared inventory — reserve online and collect in store." />
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="grid gap-3 content-start">{list.filter((s) => s.storeType === "showroom").map((s) => <div key={s.id} className="card p-5 grid gap-2 text-sm"><h2 className="font-semibold text-lg">{s.name}</h2><p className="flex gap-2"><MapPin size={16} className="text-accent shrink-0" />{s.address}</p><p className="flex gap-2"><Phone size={16} className="text-accent shrink-0" />{s.phone}</p><p className="flex gap-2"><Clock size={16} className="text-accent shrink-0" />{s.openingHours}</p></div>)}</div>
        <div className="card overflow-hidden aspect-video lg:aspect-auto lg:min-h-80"><iframe title="Map" className="w-full h-full min-h-72 border-0" loading="lazy" src="https://www.google.com/maps?q=Galle+Road+Colombo+03&output=embed" /></div>
      </div>
    </div>
  );
}
