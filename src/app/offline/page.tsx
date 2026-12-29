import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata = {
  title: "You are offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <div className="min-h-[70vh] container-x grid place-items-center py-16">
      <div className="card max-w-md w-full p-8 text-center grid gap-4 place-items-center">
        <span className="grid place-items-center w-14 h-14 rounded-2xl bg-accent/10 text-accent">
          <WifiOff size={28} />
        </span>
        <h1 className="text-2xl font-bold">You&apos;re offline</h1>
        <p className="text-sm text-mute leading-relaxed">
          Check your internet connection and try again. Cart, checkout, account, and order tracking require a live connection.
        </p>
        <div className="flex gap-2">
          <Link href="/" className="btn btn-primary">
            Try home page
          </Link>
          <Link href="/products" className="btn btn-ghost">
            Browse products
          </Link>
        </div>
      </div>
    </div>
  );
}
