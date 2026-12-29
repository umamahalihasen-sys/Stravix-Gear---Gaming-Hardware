import type { ReactNode } from "react";
import { Header, Footer } from "@/components/site";
import { WhatsAppButton } from "@/components/client";
import { COMPANY } from "@/lib/utils";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
      <WhatsAppButton number={COMPANY.whatsapp} />
    </>
  );
}
