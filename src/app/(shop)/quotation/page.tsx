import { getSession } from "@/lib/auth";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { QuotationForm } from "@/components/forms";

export const metadata = { title: "Request a Quotation" };
export default async function QuotationPage() {
  const s = await getSession();
  return (
    <div className="container-x pb-14 max-w-3xl">
      <Breadcrumbs items={[["Quotation request"]]} /><PageTitle title="Request a Quotation" sub="Corporate, bulk and custom-build pricing. We reply within one working day." />
      <QuotationForm user={s ? { name: s.fullName, email: s.email, phone: s.phone ?? "" } : undefined} />
    </div>
  );
}
