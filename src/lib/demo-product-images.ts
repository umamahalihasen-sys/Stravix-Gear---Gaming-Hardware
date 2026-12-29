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

// Keep the curated sample catalogue explicit: category-level hashing can select unrelated art.
export const SAMPLE_PRODUCT_IMAGES: Record<string, string> = {
  "CPU-001": "/images/products/CPU-001/01-main.svg",
  "CPU-002": "/images/products/CPU-002/01-main.svg",
  "CPU-003": "/images/products/CPU-003/01-main.svg",
  "CPU-004": "/images/products/CPU-004/01-main.svg",
  "CPU-005": "/images/products/CPU-005/01-main.svg",
  "CPU-006": "/images/products/CPU-006/01-main.svg",
  "GPU-001": "/images/products/GPU-001/01-main.svg",
  "GPU-002": "/images/products/GPU-002/01-main.svg",
  "GPU-003": "/images/products/GPU-003/01-main.svg",
  "GPU-004": "/images/products/GPU-004/01-main.svg",
  "GPU-005": "/images/products/GPU-005/01-main.svg",
  "GPU-006": "/images/products/GPU-006/01-main.svg",
  "MB-001": "/images/products/MB-001/01-main.svg",
  "MB-002": "/images/products/MB-002/01-main.svg",
  "MB-003": "/images/products/MB-003/01-main.svg",
  "MB-004": "/images/products/MB-004/01-main.svg",
  "MB-005": "/images/products/MB-005/01-main.svg",
  "RAM-001": "/images/products/RAM-001/01-main.svg",
  "RAM-002": "/images/products/RAM-002/01-main.svg",
  "RAM-003": "/images/products/RAM-003/01-main.svg",
  "RAM-004": "/images/products/RAM-004/01-main.svg",
  "RAM-005": "/images/products/RAM-005/01-main.svg",
  "SSD-001": "/images/products/SSD-001/01-main.svg",
  "SSD-002": "/images/products/SSD-002/01-main.svg",
  "SSD-003": "/images/products/SSD-003/01-main.svg",
  "SSD-004": "/images/products/SSD-004/01-main.svg",
  "HDD-001": "/images/products/HDD-001/01-main.svg",
  "EXT-001": "/images/products/EXT-001/01-main.svg",
  "PSU-001": "/images/products/PSU-001/01-main.svg",
  "PSU-002": "/images/products/PSU-002/01-main.svg",
  "PSU-003": "/images/products/PSU-003/01-main.svg",
  "PSU-004": "/images/products/PSU-004/01-main.svg",
  "PSU-005": "/images/products/PSU-005/01-main.svg",
  "CASE-001": "/images/products/CASE-001/01-main.svg",
  "CASE-002": "/images/products/CASE-002/01-main.svg",
  "CASE-003": "/images/products/CASE-003/01-main.svg",
  "CASE-004": "/images/products/CASE-004/01-main.svg",
  "CASE-005": "/images/products/CASE-005/01-main.svg",
  "COOL-001": "/images/products/COOL-001/01-main.svg",
  "COOL-002": "/images/products/COOL-002/01-main.svg",
  "COOL-003": "/images/products/COOL-003/01-main.svg",
  "FAN-001": "/images/products/FAN-001/01-main.svg",
  "FAN-002": "/images/products/FAN-002/01-main.svg",
  "MON-001": "/images/products/MON-001/01-main.svg",
  "MON-002": "/images/products/MON-002/01-main.svg",
  "MON-003": "/images/products/MON-003/01-main.svg",
  "MON-004": "/images/products/MON-004/01-main.svg",
  "PER-001": "/images/products/PER-001/01-main.svg",
  "PER-002": "/images/products/PER-002/01-main.svg",
  "PER-003": "/images/products/PER-003/01-main.svg",
  "PER-004": "/images/products/PER-004/01-main.svg",
  "PER-005": "/images/products/PER-005/01-main.svg",
  "NET-001": "/images/products/NET-001/01-main.svg",
  "NET-002": "/images/products/NET-002/01-main.svg",
  "NET-003": "/images/products/NET-003/01-main.svg",
  "NET-004": "/images/products/NET-004/01-main.svg",
  "SYS-001": "/images/products/SYS-001/01-main.svg",
  "PER-010": "/images/products/PER-010/01-main.svg",
  "PER-013": "/images/products/PER-013/01-main.svg",
  "PER-014": "/images/products/PER-014/01-main.svg",
  "STR-001": "/images/products/STR-001/01-main.svg",
  "STR-002": "/images/products/STR-002/01-main.svg",
  "UPS-001": "/images/products/UPS-001/01-main.svg",
  "UPS-002": "/images/products/UPS-002/01-main.svg",
  "CAB-001": "/images/products/CAB-001/01-main.svg",
  "MON-009": "/images/products/MON-009/01-main.svg",
  "GPU-NEW-5080-FE": "/images/products/GPU-NEW-5080-FE/01-main.svg",
};

export function sampleProductImage(sku: string): string | null {
  return SAMPLE_PRODUCT_IMAGES[sku] ?? null;
}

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
  const mappedImage = sampleProductImage(sku);
  if (mappedImage) return mappedImage;
  if (!categorySlug) return null;
  const photos = PHOTOS[photoGroup(categorySlug)];
  let hash = 0;
  for (const char of sku) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const photo = photos[hash % photos.length];
  return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=960&q=85`;
}

export function withDemoProductImage<T extends { sku: string; category_slug: string | null; image: string | null }>(product: T): T {
  const mappedImage = sampleProductImage(product.sku);
  if (mappedImage) return { ...product, image: mappedImage };
  if (product.image && !product.image.startsWith("/images/products/")) return product;
  const image = demoProductImage(product.sku, product.category_slug);
  return image ? { ...product, image } : product;
}

export function isGeneratedProductImage(url: string): boolean {
  return url.startsWith("/images/products/");
}
