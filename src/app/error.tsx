"use client";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] container-x grid place-items-center py-16">
      <div className="card max-w-md w-full p-8 text-center grid gap-4 place-items-center">
        <span className="grid place-items-center w-14 h-14 rounded-2xl bg-bad/10 text-bad">
          <AlertTriangle size={28} />
        </span>
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="text-sm text-mute">
          {error.digest
            ? `An unexpected error occurred (ref: ${error.digest}).`
            : "We encountered an unexpected error loading this page."}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={reset} className="btn btn-primary">
            Try again
          </button>
          <Link href="/" className="btn btn-ghost">
            Back to store
          </Link>
        </div>
      </div>
    </div>
  );
}
