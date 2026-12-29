import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isSafeInternalPath } from "@/lib/utils";
import { AuthForm } from "@/components/forms";

export const metadata = { title: "Create your account" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  const sp = await searchParams;
  const s = await getSession();
  if (s) redirect(isSafeInternalPath(sp.next));
  return (
    <div className="container-x py-14 max-w-md">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="text-mute text-sm mt-1 mb-6">Track orders, save builds and claim warranties</p>
      <AuthForm mode="register" next={sp.next} token={sp.token} />
    </div>
  );
}
