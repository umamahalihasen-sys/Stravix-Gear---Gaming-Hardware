import Link from "next/link";
import { SearchX } from "lucide-react";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="min-h-[60vh] container-x grid place-items-center py-16">
      <div className="card max-w-md w-full p-8 text-center grid gap-4 place-items-center">
        <span className="grid place-items-center w-14 h-14 rounded-2xl bg-accent/10 text-accent">
          <SearchX size={28} />
        </span>
        <p className="mono text-xs uppercase tracking-widest text-accent">404</p>
        <h1 className="text-2xl font-bold">Page not found</h1>
        <p className="text-sm text-mute">
          The page or product you&apos;re looking for may have moved or is no longer available.
        </p>
        <div className="flex gap-2">
          <Link href="/" className="btn btn-primary">
            Home
          </Link>
          <Link href="/products" className="btn btn-ghost">
            Browse products
          </Link>
        </div>
      </div>
    </div>
  );
}
