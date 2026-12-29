import Link from "next/link";
import { sql } from "drizzle-orm";
import { User, Phone, MapPin, Clock, Mail, Cpu, ShieldCheck, Truck, CreditCard, Headphones } from "lucide-react";
import { getSession, isStaff } from "@/lib/auth";
import { getContentJson, getCategoryTree, q } from "@/lib/catalog";
import { getCartId } from "@/lib/commerce";
import { COMPANY } from "@/lib/utils";
import { SiteHeader, NewsletterForm, type HeaderCategory } from "./client";

export const NAV: [string, string][] = [
  ["/", "Home"],
  ["/products", "Products"],
  ["/pc-builder", "PC Builder"],
  ["/contact", "Contact"],
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="Stravix Gear home">
      <span className="grid place-items-center w-9 h-9 rounded-xl bg-accent text-white shadow-xs">
        <Cpu size={19} strokeWidth={2.2} />
      </span>
      <span className="font-display font-bold text-[19px] leading-none tracking-tight text-ink">
        Stravix<span className="text-accent"> Gear</span>
      </span>
    </Link>
  );
}

export async function Header() {
  const [s, ann, cats] = await Promise.all([
    getSession(),
    getContentJson<string[]>("json_announcements", []),
    getCategoryTree(),
  ]);
  let cart = 0;
  let wish = 0;
  const cartId = await getCartId(s?.id ?? null);
  if (cartId) {
    cart = (await q<{ n: number }>(sql`select coalesce(sum(quantity),0)::int as n from cart_items where cart_id=${cartId}::uuid`))[0].n;
  }
  if (s) {
    wish = (await q<{ n: number }>(sql`select count(*)::int as n from wishlists where user_id=${s.id}::uuid`))[0].n;
  }
  const categories: HeaderCategory[] = cats.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    product_count: c.product_count,
    children: c.children.map((k) => ({ id: k.id, name: k.name, slug: k.slug, product_count: k.product_count })),
  }));
  return (
    <SiteHeader
      signedIn={!!s}
      isStaff={isStaff(s)}
      userName={s?.fullName ?? ""}
      cartCount={cart}
      wishCount={wish}
      categories={categories}
      announcements={Array.isArray(ann) ? ann.filter((x) => typeof x === "string") : []}
    />
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h4 className="font-semibold mb-4 text-sm text-ink">{title}</h4>
      <ul className="space-y-2.5 text-sm text-mute">
        {links.map(([h, l]) => (
          <li key={h}>
            <Link href={h} className="hover:text-accent transition-colors">
              {l}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TRUST = [
  { icon: Truck, title: "Islandwide delivery", text: "Free over Rs. 50,000" },
  { icon: ShieldCheck, title: "Genuine warranty", text: "Official local warranty" },
  { icon: CreditCard, title: "Secure payments", text: "Cards, bank transfer, COD" },
  { icon: Headphones, title: "Expert support", text: "Build advice & after-sales" },
];

export function Footer() {
  return (
    <footer className="border-t border-line mt-16 sm:mt-20 bg-surface no-print">
      <div className="border-b border-line bg-bg">
        <div className="container-x grid grid-cols-2 lg:grid-cols-4 gap-5 py-7">
          {TRUST.map((t) => (
            <div key={t.title} className="flex items-start gap-3">
              <span className="grid place-items-center w-9 h-9 rounded-lg bg-accent/10 text-accent shrink-0">
                <t.icon size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{t.title}</p>
                <p className="text-xs text-mute mt-0.5">{t.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="container-x py-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-4 text-sm text-mute">
          <Logo />
          <p className="max-w-sm leading-relaxed">
            {COMPANY.tagline} Genuine hardware, transparent pricing, and dependable technical support from our Colombo showroom.
          </p>
          <ul className="space-y-2.5">
            <li className="flex gap-2.5">
              <MapPin size={16} className="shrink-0 text-accent mt-0.5" />
              <span>{COMPANY.address}</span>
            </li>
            <li className="flex gap-2.5">
              <Phone size={16} className="shrink-0 text-accent mt-0.5" />
              <a href={`tel:${COMPANY.phone.replace(/\s+/g, "")}`} className="hover:text-accent transition-colors">{COMPANY.phone}</a>
            </li>
            <li className="flex gap-2.5">
              <Mail size={16} className="shrink-0 text-accent mt-0.5" />
              <a href={`mailto:${COMPANY.email}`} className="hover:text-accent transition-colors">{COMPANY.email}</a>
            </li>
            <li className="flex gap-2.5">
              <Clock size={16} className="shrink-0 text-accent mt-0.5" />
              <span>{COMPANY.hours}</span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-2">
          <FooterColumn
            title="Shop"
            links={[
              ["/products", "All products"],
              ["/products?category=complete-systems", "Gaming PCs"],
              ["/categories", "Categories"],
              ["/brands", "Brands"],
              ["/deals", "Deals"],
              ["/pc-builder", "PC Builder"],
              ["/compare", "Compare"],
            ]}
          />
        </div>
        <div className="lg:col-span-2">
          <FooterColumn
            title="Support"
            links={[
              ["/order-tracking", "Order tracking"],
              ["/warranty", "Warranty claim"],
              ["/support", "Technical support"],
              ["/quotation", "Request a quotation"],
              ["/faq", "FAQ"],
              ["/store-location", "Store location"],
            ]}
          />
        </div>
        <div className="lg:col-span-2">
          <FooterColumn
            title="Policies"
            links={[
              ["/policies/shipping", "Delivery policy"],
              ["/policies/warranty", "Warranty policy"],
              ["/policies/return", "Return policy"],
              ["/policies/refund", "Refund policy"],
              ["/policies/privacy", "Privacy policy"],
              ["/policies/terms", "Terms & conditions"],
            ]}
          />
        </div>
        <div className="space-y-4 sm:col-span-2 lg:col-span-2">
          <div>
            <h4 className="font-semibold text-sm text-ink">Newsletter</h4>
            <p className="text-sm text-mute mt-2 mb-3">New arrivals and exclusive hardware deals, straight to your inbox.</p>
            <NewsletterForm />
          </div>
          <div>
            <h4 className="font-semibold text-sm text-ink mb-2.5">Payments accepted</h4>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-medium text-mute">
              {["Visa", "Mastercard", "Bank transfer", "Cash on delivery"].map((x) => (
                <span key={x} className="badge">
                  {x}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-line py-4 text-xs text-mute bg-bg">
        <div className="container-x flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>© {new Date().getFullYear()} {COMPANY.name}. All rights reserved.</p>
          <p>Developed by {COMPANY.legal}</p>
        </div>
      </div>
    </footer>
  );
}
