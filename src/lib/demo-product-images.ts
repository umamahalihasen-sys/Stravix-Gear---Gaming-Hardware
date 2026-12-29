const PHOTOS: Record<string, string[]> = {
  hardware: [
    "photo-1518770660439-4636190af475",
    "photo-1591799264318-7e6ef8ddb7ea",
    "photo-1587202372775-e229f172b9d7",
  ],
  computer: [
    "photo-1593640408182-31c70c8268f5",
    "photo-1593305841991-05c297ba4575",
    "photo-1591488320449-011701bb6704",
  ],
  storage: ["photo-1597872200969-2b65d56bd16b", "photo-1518770660439-4636190af475"],
  monitor: ["photo-1527443224154-c4a3942d3acf", "photo-1593640408182-31c70c8268f5"],
  keyboard: ["photo-1587829741301-dc798b83add3", "photo-1595225476474-87563907a212"],
  mouse: ["photo-1527814050087-3793815479db"],
  headset: ["photo-1505740420928-5e560c06d30e", "photo-1599669454699-248893623440"],
  networking: ["photo-1558494949-ef010cbdcc31", "photo-1518770660439-4636190af475"],
};

function photoGroup(categorySlug: string): string {
  if (
    /^(processors|intel-core|amd-ryzen|graphics-cards|nvidia-geforce|amd-radeon|motherboards|memory-ram|power-supplies|cooling-systems|air-coolers|liquid-cooling|case-fans)$/.test(categorySlug) ||
    /^(mb-|ddr|desktop-ram|laptop-ram|psu-)/.test(categorySlug)
  ) {
    return "hardware";
  }
  if (/^(storage|nvme-ssd|sata-ssd|hdd|external-storage)$/.test(categorySlug)) return "storage";
  if (/^(monitors|gaming-monitors|professional-monitors|office-monitors)$/.test(categorySlug)) return "monitor";
  if (categorySlug === "keyboards") return "keyboard";
  if (categorySlug === "mice") return "mouse";
  if (categorySlug === "headsets") return "headset";
  if (/^(networking|routers|switches|access-points|network-cables)$/.test(categorySlug)) return "networking";
  if (categorySlug === "speakers") return "computer";
  if (/^(peripherals|mouse-pads|controllers|gaming-chairs)$/.test(categorySlug)) return "computer";
  return "computer";
}

export function demoProductImage(sku: string, categorySlug: string | null): string | null {
  if (!categorySlug) return null;
  const photos = PHOTOS[photoGroup(categorySlug)];
  let hash = 0;
  for (const char of sku) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const photo = photos[hash % photos.length];
  return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=960&q=85`;
}

export function withDemoProductImage<T extends { sku: string; category_slug: string | null; image: string | null }>(product: T): T {
  if (product.image && !product.image.startsWith("/images/products/")) return product;
  const image = demoProductImage(product.sku, product.category_slug);
  return image ? { ...product, image } : product;
}

export function isGeneratedProductImage(url: string): boolean {
  return url.startsWith("/images/products/");
}
