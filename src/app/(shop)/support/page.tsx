import { getSession } from "@/lib/auth";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { SupportForm } from "@/components/forms";

export const metadata = { title: "Technical Support" };
export default async function SupportPage() {
  const s = await getSession();
  return (
    <div className="container-x pb-14 max-w-3xl">
      <Breadcrumbs items={[["Technical support"]]} /><PageTitle title="Technical Support" sub="Describe your issue — our technicians will respond by email. Existing warranty issues? File a warranty claim instead." />
      <SupportForm user={s ? { name: s.fullName, email: s.email } : undefined} />
    </div>
  );
}
