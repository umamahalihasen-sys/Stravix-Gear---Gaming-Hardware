import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { isSafeInternalPath } from "@/lib/utils";
import { AuthForm } from "@/components/forms";

export const metadata = { title: "Forgot password" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  const sp = await searchParams;
  const s = await getSession();
  if (s) redirect(isSafeInternalPath(sp.next));
  return (
    <div className="container-x py-14 max-w-md">
      <h1 className="text-3xl font-bold">Forgot password</h1>
      <p className="text-mute text-sm mt-1 mb-6">We&apos;ll email you a reset link</p>
      <AuthForm mode="forgot" next={sp.next} token={sp.token} />
      <p className="text-sm text-mute mt-4">
        <Link href="/login" className="text-accent hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
