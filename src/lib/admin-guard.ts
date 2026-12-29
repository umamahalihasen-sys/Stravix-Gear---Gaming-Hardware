import { redirect } from "next/navigation";
import { getSession } from "./auth";
import { canAccess } from "./utils";

/** Server-side page guard: staff only, and only for sections their role may open. */
export async function guard(section: string) {
  const s = await getSession();
  if (!s) redirect(`/login?next=/admin`);
  if (!s.roles.some((r) => r !== "customer")) redirect("/account");
  if (!canAccess(s.roles, section)) redirect("/admin?denied=1");
  return s;
}
