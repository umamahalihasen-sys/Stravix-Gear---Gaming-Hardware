import { CATS } from "./seed-data";
import { PRODUCTS, type ProductTuple } from "./seed-products";

export type SampleProduct = {
  sku: string;
  name: string;
  modelNumber: string | null;
  brand: string;
  category: string;
  price: number;
  originalPrice: number | null;
  warrantyMonths: number;
  specs: Record<string, string>;
  featured: boolean;
  verificationUrl: string | null;
};

export const EXTRA_CATEGORIES = [
  { name: "Gaming Accessories", slug: "gaming-accessories", parentSlug: "peripherals" },
  { name: "Streaming Equipment", slug: "streaming-equipment", parentSlug: "peripherals" },
  { name: "UPS & Surge Protectors", slug: "ups-surge-protectors", parentSlug: "power-supplies" },
  { name: "Cables & Adapters", slug: "cables-adapters", parentSlug: "networking" },
] as const;

const REQUIRED_CATEGORY_SLUGS = [
  "nvidia-geforce",
  "amd-ryzen",
  "mb-atx",
  "ddr5",
  "nvme-ssd",
  "psu-750w",
  "case-atx",
  "air-coolers",
  "gaming-monitors",
  "keyboards",
  "mice",
  "headsets",
  "gaming-accessories",
  "gaming-pcs",
  "routers",
  "streaming-equipment",
  "speakers",
  "controllers",
  "ups-surge-protectors",
  "cables-adapters",
] as const;

const INCLUDED_EXISTING_SKUS = new Set([
  "PER-004",
  "PER-005",
  "PER-010",
  "NET-001",
  "NET-002",
  "NET-003",
  "NET-004",
  "SYS-001",
  "PER-013",
  "PER-014",
]);

const CATEGORY_OVERRIDES: Record<string, string> = {
  "PER-005": "gaming-accessories",
  "NET-004": "cables-adapters",
};

const additions: SampleProduct[] = [
  {
    sku: "STR-001",
    name: "Elgato Stream Deck Neo",
    modelNumber: "10GBJ9901",
    brand: "Elgato",
    category: "streaming-equipment",
    price: 39900,
    originalPrice: null,
    warrantyMonths: 24,
    featured: false,
    verificationUrl: null,
    specs: {
      "Customizable Keys": "8 scissor keys",
      Display: "LCD Infobar with two touch points",
      Connectivity: "USB 2.0 or later, USB-C",
      Compatibility: "Windows, macOS",
      "Cable Length": "0.9 m",
      Software: "Elgato Stream Deck app",
    },
  },
  {
    sku: "STR-002",
    name: "Logitech C922 Pro HD Stream Webcam",
    modelNumber: "960-001087",
    brand: "Logitech",
    category: "streaming-equipment",
    price: 33900,
    originalPrice: null,
    warrantyMonths: 12,
    featured: false,
    verificationUrl: "https://www.logitech.com/en-us/shop/p/c922-pro-stream-webcam.960-001087",
    specs: {
      Resolution: "1920 x 1080 at 30 fps; 1280 x 720 at 60 fps",
      Focus: "Autofocus with automatic light correction",
      "Field of View": "78 degrees diagonal",
      Microphones: "2 omnidirectional stereo microphones",
      Connectivity: "USB-A",
    },
  },
  {
    sku: "UPS-001",
    name: "APC Back-UPS BX1100C-IN 1100VA",
    modelNumber: "BX1100C-IN",
    brand: "APC",
    category: "ups-surge-protectors",
    price: 49900,
    originalPrice: null,
    warrantyMonths: 24,
    featured: false,
    verificationUrl: null,
    specs: {
      Capacity: "1100 VA / 660 W",
      Topology: "Line-interactive",
      "Output Voltage": "230 V",
      Protection: "Battery backup and surge protection",
    },
  },
  {
    sku: "UPS-002",
    name: "CyberPower UT1500E 1500VA Line-Interactive UPS",
    modelNumber: "UT1500E",
    brand: "CyberPower",
    category: "ups-surge-protectors",
    price: 64900,
    originalPrice: null,
    warrantyMonths: 24,
    featured: false,
    verificationUrl: "https://www.cyberpower.com/eu/en/product/sku/ut1500e",
    specs: {
      Capacity: "1500 VA / 900 W",
      Topology: "Line-interactive",
      "Output Voltage": "230 V",
      "Voltage Regulation": "Automatic voltage regulation",
      Protection: "Battery backup and surge protection",
    },
  },
  {
    sku: "CAB-001",
    name: "Anker 555 USB-C Hub 8-in-1",
    modelNumber: "A8383",
    brand: "Anker",
    category: "cables-adapters",
    price: 45900,
    originalPrice: null,
    warrantyMonths: 18,
    featured: false,
    verificationUrl: "https://www.anker.com/products/a8383",
    specs: {
      Ports: "HDMI, Gigabit Ethernet, USB-C, 2x USB-A, SD, microSD",
      HDMI: "Up to 4K at 60 Hz",
      "Power Delivery": "Up to 100 W pass-through",
      "Data Transfer": "Up to 10 Gbps on USB data ports",
      Compatibility: "USB-C host with DisplayPort Alt Mode",
    },
  },
  {
    sku: "MON-009",
    name: "Acer Nitro XV272U V3 27-inch QHD Gaming Monitor",
    modelNumber: "XV272U V3",
    brand: "Acer",
    category: "gaming-monitors",
    price: 129000,
    originalPrice: null,
    warrantyMonths: 36,
    featured: false,
    verificationUrl: null,
    specs: {
      "Screen Size": "27 in",
      Resolution: "2560 x 1440",
      Panel: "IPS",
      "Refresh Rate": "180 Hz",
      "Response Time": "1 ms VRB",
      "Adaptive Sync": "AMD FreeSync Premium",
      Connectivity: "2x HDMI 2.0, DisplayPort 1.4",
    },
  },
  {
    sku: "GPU-NEW-5080-FE",
    name: "NVIDIA GeForce RTX 5080 Founders Edition 16GB",
    modelNumber: "RTX 5080 Founders Edition",
    brand: "NVIDIA",
    category: "nvidia-geforce",
    price: 699000,
    originalPrice: null,
    warrantyMonths: 36,
    featured: false,
    verificationUrl: "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/",
    specs: {
      Chipset: "NVIDIA GeForce RTX 5080",
      Memory: "16 GB GDDR7",
      "Memory Bus": "256-bit",
      "Boost Clock": "2.62 GHz",
      Interface: "PCI Express 5.0",
      "Total Graphics Power": "360 W",
      "Recommended PSU": "850 W",
      Outputs: "3x DisplayPort 2.1b, 1x HDMI 2.1b",
    },
  },
];

function extractModelNumber(name: string): string | null {
  const patterns = [
    /\bCore\s+i[3579]-\d{4,5}[A-Z]{0,2}\b/i,
    /\bRyzen\s+[3579]\s+\d{4,5}[A-Z]{0,3}\b/i,
    /\b(?:GeForce\s+)?RTX\s+\d{4}(?:\s+(?:SUPER|Ti))?\b/i,
    /\b(?:Radeon\s+)?RX\s+\d{4}(?:\s+(?:XT|XTX|GRE))?\b/i,
    /\b\d{2}[A-Z]{2,8}\d{2,5}(?:-[A-Z0-9]+)?\b/i,
    /\b[A-Z]{1,8}\d{2,5}[A-Z0-9]*(?:-[A-Z0-9]+)?\b/i,
  ];

  for (const pattern of patterns) {
    const match = name.match(pattern);
    if (match) return match[0];
  }
  return null;
}

function asSampleProduct(product: ProductTuple, categoryOverride?: string): SampleProduct {
  const [sku, name, brand, category, price, originalPrice, warrantyMonths, specs, featured] = product;
  const resolvedCategory = categoryOverride ?? category;
  const customSystem = /^(gaming-pcs|office-pcs|workstations|mini-pcs)$/.test(resolvedCategory)
    ? name.match(/\b(?:PHANTOM|APEX|ARENA|CREATOR|S12\s+Pro)\b/i)?.[0] ?? null
    : null;
  return {
    sku,
    name,
    modelNumber: customSystem ?? extractModelNumber(name),
    brand,
    category: resolvedCategory,
    price,
    originalPrice: originalPrice > 0 ? originalPrice : null,
    warrantyMonths,
    specs,
    featured: featured ?? false,
    verificationUrl: null,
  };
}

const existingAdditions = PRODUCTS.filter(([sku]) => INCLUDED_EXISTING_SKUS.has(sku));

if (existingAdditions.length !== INCLUDED_EXISTING_SKUS.size) {
  throw new Error("The curated sample catalogue references a missing source product.");
}

export const SAMPLE_PRODUCTS: SampleProduct[] = [
  ...PRODUCTS.slice(0, 50).map((product) => asSampleProduct(product)),
  ...existingAdditions.map((product) =>
    asSampleProduct(product, CATEGORY_OVERRIDES[product[0]]),
  ),
  ...additions,
];

const availableCategorySlugs = new Set([
  ...CATS.flatMap(([, parentSlug, children]) => [
    parentSlug,
    ...children.map(([, slug]) => slug),
  ]),
  ...EXTRA_CATEGORIES.map(({ slug }) => slug),
]);

export function validateSampleCatalogue(): void {
  if (SAMPLE_PRODUCTS.length < 50) {
    throw new Error("The sample catalogue must contain at least 50 products.");
  }

  const seenSkus = new Set<string>();
  for (const product of SAMPLE_PRODUCTS) {
    if (seenSkus.has(product.sku)) {
      throw new Error(`Duplicate sample SKU: ${product.sku}`);
    }
    seenSkus.add(product.sku);

    if (!availableCategorySlugs.has(product.category)) {
      throw new Error(`Sample product ${product.sku} has an undefined category.`);
    }
    if (!product.name.trim() || !product.brand.trim() || product.price <= 0) {
      throw new Error(`Sample product ${product.sku} is missing required catalogue data.`);
    }
    if (product.originalPrice !== null && product.originalPrice <= product.price) {
      throw new Error(`Sample product ${product.sku} has an invalid original price.`);
    }
    if (Object.keys(product.specs).length === 0) {
      throw new Error(`Sample product ${product.sku} has no technical specifications.`);
    }
  }

  const includedCategories = new Set(SAMPLE_PRODUCTS.map(({ category }) => category));
  const missingCategories = REQUIRED_CATEGORY_SLUGS.filter((slug) => !includedCategories.has(slug));
  if (missingCategories.length > 0) {
    throw new Error(`Sample catalogue is missing category coverage: ${missingCategories.join(", ")}`);
  }
}
