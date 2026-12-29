"use client";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="card p-10 text-center grid gap-4 place-items-center max-w-lg mx-auto my-12">
      <AlertTriangle size={34} className="text-bad" />
      <h1 className="text-xl font-bold">Admin panel error</h1>
      <p className="text-sm text-mute">
        {error.digest ? `Reference: ${error.digest}` : "An unexpected error occurred while loading this admin view."}
      </p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary" onClick={reset}>
          Retry
        </button>
        <Link href="/admin" className="btn btn-ghost">
          Dashboard
        </Link>
      </div>
    </div>
  );
}
