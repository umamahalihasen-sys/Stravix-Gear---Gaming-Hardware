import { Phone, MessageCircle, Mail, MapPin, Clock } from "lucide-react";
import { getSession } from "@/lib/auth";
import { COMPANY } from "@/lib/utils";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { SupportForm } from "@/components/forms";

export const metadata = { title: "Contact Us" };

export default async function ContactPage() {
  const s = await getSession();
  const rows = [
    { Icon: Phone, title: "Telephone", value: COMPANY.phone, href: `tel:${COMPANY.phone.replace(/\s/g, "")}` },
    { Icon: MessageCircle, title: "WhatsApp", value: `+${COMPANY.whatsapp}`, href: `https://wa.me/${COMPANY.whatsapp}` },
    { Icon: Mail, title: "Email", value: COMPANY.email, href: `mailto:${COMPANY.email}` },
    { Icon: MapPin, title: "Showroom", value: COMPANY.address, href: undefined },
    { Icon: Clock, title: "Opening hours", value: COMPANY.hours, href: undefined },
  ];
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["Contact us"]]} />
      <PageTitle title="Contact Us" sub="Questions about a product, order or build? We'd love to help." />
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="grid gap-3 content-start">
          {rows.map(({ Icon, title, value, href }) => (
            <div key={title} className="card p-4 flex gap-3">
              <Icon className="text-accent shrink-0" size={20} />
              <div>
                <p className="label !mb-0">{title}</p>
                {href ? (
                  <a className="text-sm hover:text-accent" href={href}>
                    {value}
                  </a>
                ) : (
                  <p className="text-sm">{value}</p>
                )}
              </div>
            </div>
          ))}
          <div className="card overflow-hidden aspect-video">
            <iframe
              title="Showroom map"
              className="w-full h-full border-0"
              loading="lazy"
              src="https://www.google.com/maps?q=Galle+Road+Colombo+03&output=embed"
            />
          </div>
        </div>
        <SupportForm kind="contact" user={s ? { name: s.fullName, email: s.email } : undefined} />
      </div>
    </div>
  );
}
