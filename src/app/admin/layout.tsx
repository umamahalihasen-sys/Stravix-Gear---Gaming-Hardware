import type { ReactNode } from "react";
import { getSession } from "@/lib/auth";
import { canAccess, label } from "@/lib/utils";
import { redirect } from "next/navigation";
import { AdminChrome } from "@/components/admin-chrome";

export const metadata = {
  title: { default: "Admin", template: "%s | Stravix Admin" },
  robots: { index: false, follow: false },
};

const SECTIONS = [
  "dashboard",
  "products",
  "catalog",
  "inventory",
  "orders",
  "payments",
  "customers",
  "quotations",
  "warranty",
  "support",
  "pos",
  "promotions",
  "content",
  "reports",
  "staff",
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login?next=/admin");
  if (!s.roles.some((r) => r !== "customer")) redirect("/account");
  const allowed = SECTIONS.filter((sec) => canAccess(s.roles, sec));
  return (
    <AdminChrome allowed={allowed} userName={s.fullName} roles={s.roles.map(label).join(", ")}>
      {children}
    </AdminChrome>
  );
}
