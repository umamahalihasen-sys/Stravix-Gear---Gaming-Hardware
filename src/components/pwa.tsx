"use client";
import { useEffect } from "react";

/** Registers the privacy-safe service worker in production builds. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // SW registration failure should never break the storefront.
    });
  }, []);
  return null;
}
