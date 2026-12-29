import type { MetadataRoute } from "next";

/** Web App Manifest — makes Stravix Gear installable on Windows, macOS, Android, iOS. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Stravix Gear — Gaming Hardware & PC Components",
    short_name: "Stravix Gear",
    id: "/",
    description:
      "Genuine gaming hardware, PC components and accessories in Sri Lanka. Build your PC, compare specs, pay online or collect from our Colombo showroom.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#2563eb",
    lang: "en",
    categories: ["shopping", "business", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
    ],
    shortcuts: [
      { name: "PC Builder", short_name: "Builder", url: "/pc-builder" },
      { name: "Deals", short_name: "Deals", url: "/deals" },
      { name: "Track my order", short_name: "Track", url: "/order-tracking" },
      { name: "Warranty claim", short_name: "Warranty", url: "/warranty" },
    ],
  };
}
