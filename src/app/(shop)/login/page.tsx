import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isSafeInternalPath } from "@/lib/utils";
import { AuthForm } from "@/components/forms";

export const metadata = { title: "Welcome back" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  const sp = await searchParams;
  const s = await getSession();
  if (s) redirect(isSafeInternalPath(sp.next));
  return (
    <div className="container-x py-14 max-w-md">
      <h1 className="text-3xl font-bold">Welcome back</h1>
      <p className="text-mute text-sm mt-1 mb-6">Sign in to your Stravix Gear account</p>
      <AuthForm mode="login" next={sp.next} token={sp.token} />
      {process.env.NODE_ENV !== "production" && (
        <details className="card p-4 mt-4 text-xs text-mute">
          <summary className="cursor-pointer font-medium text-ink">Demo accounts (dev only)</summary>
          <ul className="mt-2 space-y-1 mono">
            <li>Customer: customer@example.com / Customer@123</li>
            <li>Admin: admin@stravixgear.lk / Admin@12345</li>
            <li>Staff: sales@, inventory@, support@, cashier@stravixgear.lk / Staff@12345</li>
          </ul>
        </details>
      )}
    </div>
  );
}
