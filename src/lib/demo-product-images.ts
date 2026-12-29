const PHOTOS: Record<string, string[]> = {
  graphics: ["photo-1778621962156-f9b3d255fb5f"],
  processors: ["photo-1591799264318-7e6ef8ddb7ea", "photo-1494083306499-e22e4a457632"],
  motherboards: ["photo-1518770660439-4636190af475"],
  memory: ["photo-1542978709-19c95dc3bc7e", "photo-1541029071515-84cc54f84dc5"],
  hardware: ["photo-1518770660439-4636190af475"],
  computer: [
    "photo-1591238372338-22d30c883a86",
    "photo-1591238372408-8b98667c0460",
    "photo-1660855551740-4474188debdb",
  ],
  storage: ["photo-1709660850064-0ec82e1a6b5d"],
  power: ["photo-1716062890647-60feae0609d0"],
  monitor: ["photo-1626218174358-7769486c4b79", "photo-1593640408182-31c70c8268f5"],
  keyboard: ["photo-1635987391914-cb84b567e68f", "photo-1538481199705-c710c4e965fc"],
  mouse: ["photo-1615663245857-ac93bb7c39e7"],
  headset: ["photo-1560419015-7c427e8ae5ba"],
  networking: ["photo-1606904825846-647eb07f5be2"],
  streaming: ["photo-1660631228116-b3643559f611"],
  speakers: ["photo-1545454675-3531b543be5d"],
  controllers: ["photo-1612287230202-1ff1d85d1bdf"],
  accessories: ["photo-1635987391914-cb84b567e68f"],
  cables: ["photo-1473831818960-c89731aabc3e", "photo-1639675960002-2f414c58ed79"],
};

function photoGroup(categorySlug: string): string {
  if (/^(graphics-cards|nvidia-geforce|amd-radeon)$/.test(categorySlug)) return "graphics";
  if (/^(processors|intel-core|amd-ryzen)$/.test(categorySlug)) return "processors";
  if (/^(motherboards|mb-)/.test(categorySlug)) return "motherboards";
  if (/^(memory-ram|ddr|desktop-ram|laptop-ram)$/.test(categorySlug)) return "memory";
  if (/^(storage|nvme-ssd|sata-ssd|hdd|external-storage)$/.test(categorySlug)) return "storage";
  if (/^(power-supplies|psu-|ups-surge-protectors)$/.test(categorySlug)) return "power";
  if (/^(computer-cases|case-)/.test(categorySlug)) return "computer";
  if (/^(cooling-systems|air-coolers|liquid-cooling|case-fans)$/.test(categorySlug)) return "hardware";
  if (/^(monitors|gaming-monitors|professional-monitors|office-monitors)$/.test(categorySlug)) return "monitor";
  if (categorySlug === "keyboards") return "keyboard";
  if (categorySlug === "mice") return "mouse";
  if (categorySlug === "headsets") return "headset";
  if (/^(streaming-equipment)$/.test(categorySlug)) return "streaming";
  if (/^(speakers)$/.test(categorySlug)) return "speakers";
  if (/^(controllers)$/.test(categorySlug)) return "controllers";
  if (/^(cables-adapters|network-cables)$/.test(categorySlug)) return "cables";
  if (/^(networking|routers|switches|access-points)$/.test(categorySlug)) return "networking";
  if (/^(peripherals|mouse-pads|gaming-accessories|gaming-chairs)$/.test(categorySlug)) return "accessories";
  if (/^(gaming-pcs|office-pcs|workstations|mini-pcs)$/.test(categorySlug)) return "computer";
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
