import Link from "next/link";
import { AuthForm } from "@/components/forms";

export const metadata = { title: "Reset password" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="container-x py-14 max-w-md">
      <h1 className="text-3xl font-bold">Reset password</h1>
      <p className="text-mute text-sm mt-1 mb-6">Choose a new password</p>
      <AuthForm mode="reset" next={sp.next} token={sp.token} />
      <p className="text-sm text-mute mt-4">
        <Link href="/login" className="text-accent hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
