/**
 * Generates catalog presentation SVGs for every product in seed-products.ts
 * plus parent-category hero silhouettes.
 *
 * Run: node scripts/generate-product-images.mjs
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const productsOut = join(root, "public", "images", "products");
const catOut = join(root, "public", "images", "cat");

const NAVY = "#0B1220";
const BLUE = "#00B4FF";
const GREY = "#8A93A5";
const SOFT = "#E8ECF1";
const WHITE = "#FFFFFF";
const BODY = "#1A2332";
const BODY_MID = "#2A3548";
const ACCENT_SOFT = "#4A90B8";

const VIEWS = [
  { file: "01-main.svg", label: "Main", scale: 1, ox: 0, oy: -20, detail: false },
  { file: "02-front.svg", label: "Front", scale: 1.02, ox: 0, oy: -10, detail: false },
  { file: "03-side.svg", label: "Side", scale: 0.95, ox: 40, oy: -15, detail: false, side: true },
  { file: "04-detail.svg", label: "Detail", scale: 1.45, ox: -30, oy: 40, detail: true },
];

/** @typedef {{ sku: string, name: string, brand: string, category: string }} Product */

function parseProducts() {
  const src = readFileSync(join(root, "src", "db", "seed-products.ts"), "utf8");
  const products = [];
  const re = /^\s*\["([^"]+)",\s*"((?:[^"\\]|\\.)*)",\s*"([^"]+)",\s*"([^"]+)",/gm;
  let m;
  while ((m = re.exec(src))) {
    products.push({
      sku: m[1],
      name: m[2].replace(/\\"/g, '"'),
      brand: m[3],
      category: m[4],
    });
  }
  if (!products.length) throw new Error("No PRODUCTS found in seed-products.ts");
  return products;
}

function truncate(str, max = 42) {
  if (str.length <= max) return str;
  return `${str.slice(0, max - 1).trimEnd()}…`;
}

function escapeXml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function shapeKind(category, sku) {
  const c = category;
  const p = sku.split("-")[0];
  if (c === "intel-core" || c === "amd-ryzen" || p === "CPU") return "cpu";
  if (c === "nvidia-geforce" || c === "amd-radeon" || p === "GPU") return "gpu";
  if (c.startsWith("mb-") || p === "MB") return "motherboard";
  if (c === "ddr4" || c === "ddr5" || c === "desktop-ram" || c === "laptop-ram" || p === "RAM") return "ram";
  if (c === "nvme-ssd") return "nvme";
  if (c === "sata-ssd") return "ssd";
  if (c === "hdd" || c === "external-storage" || p === "HDD" || p === "EXT") return "hdd";
  if (c.startsWith("psu-") || p === "PSU") return "psu";
  if (c.startsWith("case-") || p === "CASE") return "case";
  if (c === "air-coolers" || c === "liquid-cooling" || p === "COOL") return "cooler";
  if (c === "case-fans" || p === "FAN") return "fan";
  if (c.includes("monitor") || p === "MON") return "monitor";
  if (c === "keyboards") return "keyboard";
  if (c === "mice") return "mouse";
  if (c === "headsets") return "headset";
  if (c === "speakers") return "speakers";
  if (c === "mouse-pads") return "mousepad";
  if (c === "routers" || c === "access-points") return "router";
  if (c === "switches") return "switch";
  if (c === "network-cables") return "cable";
  if (c === "controllers") return "controller";
  if (c === "gaming-chairs") return "chair";
  if (c === "mini-pcs") return "minipc";
  if (c === "gaming-pcs" || c === "office-pcs" || c === "workstations" || p === "SYS") return "tower";
  if (c === "processors") return "cpu";
  if (c === "graphics-cards") return "gpu";
  if (c === "motherboards") return "motherboard";
  if (c === "memory-ram") return "ram";
  if (c === "storage") return "nvme";
  if (c === "power-supplies") return "psu";
  if (c === "computer-cases") return "case";
  if (c === "cooling-systems") return "cooler";
  if (c === "monitors") return "monitor";
  if (c === "peripherals") return "keyboard";
  if (c === "networking") return "router";
  if (c === "complete-systems") return "tower";
  return "cpu";
}

/** Abstract hardware silhouettes — catalog presentation, not photos. */
function silhouette(kind, { side = false, detail = false } = {}) {
  const hx = (d) =>
    `<path d="${d}" fill="${BODY}" stroke="${NAVY}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const accent = (d) => `<path d="${d}" fill="${BLUE}" opacity="0.85"/>`;
  const soft = (d) => `<path d="${d}" fill="${BODY_MID}"/>`;
  const line = (x1, y1, x2, y2) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ACCENT_SOFT}" stroke-width="2" opacity="0.55"/>`;

  switch (kind) {
    case "cpu":
      return side
        ? `${hx("M420 520 h360 v80 H420 z")}${soft("M440 500 h320 v20 H440 z")}${accent("M560 540 h80 v40 H560 z")}`
        : `${hx("M380 380 h440 v440 H380 z")}
           ${soft("M420 420 h360 v360 H420 z")}
           ${accent("M540 540 h120 v120 H540 z")}
           ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => soft(`M${400 + i * 50} 360 h20 v20 H${400 + i * 50} z M${400 + i * 50} 820 h20 v20 H${400 + i * 50} z`)).join("")}
           ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => soft(`M360 ${400 + i * 50} h20 v20 H360 z M820 ${400 + i * 50} h20 v20 H820 z`)).join("")}`;
    case "gpu":
      return side
        ? `${hx("M300 480 h600 v160 H300 z")}${soft("M320 500 h200 v120 H320 z")}${accent("M860 520 h20 v80 H860 z")}${soft("M540 460 h80 v20 H540 z")}`
        : `${hx("M220 420 h760 v280 H220 z")}
           ${soft("M250 450 h280 v220 H250 z")}${soft("M560 450 h280 v220 H560 z")}${soft("M870 450 h80 v220 H870 z")}
           ${accent("M250 680 h80 v30 H250 z")}${line(560, 560, 840, 560)}${line(560, 600, 800, 600)}
           ${detail ? accent("M600 500 h160 v40 H600 z") : soft("M300 480 h80 v40 H300 z")}`;
    case "motherboard":
      return `${hx("M300 300 h600 v640 H300 z")}
        ${soft("M340 340 h200 v160 H340 z")}${accent("M380 380 h120 v80 H380 z")}
        ${soft("M580 340 h280 v40 H580 z")}${soft("M580 400 h280 v40 H580 z")}${soft("M580 460 h280 v40 H580 z")}${soft("M580 520 h280 v40 H580 z")}
        ${soft("M340 560 h160 v280 H340 z")}${line(560, 600, 860, 600)}${line(560, 680, 860, 680)}${line(560, 760, 800, 760)}
        ${accent("M700 800 h120 v40 H700 z")}`;
    case "ram":
      return side
        ? `${hx("M520 360 h80 v480 H520 z")}${accent("M540 400 h40 v40 H540 z")}`
        : `${hx("M480 320 h240 v560 H480 z")}
           ${[0, 1, 2, 3, 4, 5].map((i) => soft(`M510 ${360 + i * 70} h180 v40 H510 z`)).join("")}
           ${accent("M510 800 h180 v40 H510 z")}
           ${soft("M500 880 h200 v30 H500 z")}`;
    case "nvme":
      return `${hx("M280 500 h640 v160 H280 z")}
        ${soft("M300 520 h200 v120 H300 z")}${accent("M320 560 h80 v40 H320 z")}
        ${soft("M820 530 h80 v100 H820 z")}${line(540, 560, 780, 560)}${line(540, 600, 760, 600)}`;
    case "ssd":
      return `${hx("M340 400 h520 v400 H340 z")}
        ${soft("M380 440 h440 v40 H380 z")}${accent("M380 520 h120 v60 H380 z")}
        ${line(380, 640, 820, 640)}${line(380, 700, 780, 700)}${soft("M780 720 h60 v40 H780 z")}`;
    case "hdd":
      return `${hx("M320 380 h560 v440 H320 z")}
        ${soft("M400 460 a160 160 0 1 1 0.1 0 z")}${accent("M520 580 a40 40 0 1 1 0.1 0 z")}
        ${soft("M360 760 h480 v40 H360 z")}`;
    case "psu":
      return `${hx("M300 380 h600 v420 H300 z")}
        ${soft("M340 420 h200 v160 H340 z")}${accent("M380 460 h80 v80 H380 z")}
        ${soft("M580 420 h280 v80 H580 z")}${line(580, 560, 860, 560)}${line(580, 620, 820, 620)}
        ${soft("M340 700 h520 v60 H340 z")}`;
    case "case":
    case "tower":
      return side
        ? `${hx("M480 280 h240 v640 H480 z")}${soft("M500 300 h200 v80 H500 z")}${accent("M560 340 h80 v20 H560 z")}${line(520, 420, 680, 420)}${line(520, 500, 680, 500)}`
        : `${hx("M380 240 h440 v720 H380 z")}
           ${soft("M410 280 h380 v120 H410 z")}${accent("M470 320 h120 v40 H470 z")}
           ${soft("M420 440 h120 v320 H420 z")}${soft("M580 440 h200 v80 H580 z")}${soft("M580 560 h200 v200 H580 z")}
           ${line(600, 480, 760, 480)}${detail ? accent("M600 600 h160 v80 H600 z") : ""}`;
    case "minipc":
      return `${hx("M340 440 h520 v280 H340 z")}
        ${soft("M380 480 h200 v80 H380 z")}${accent("M400 500 h80 v40 H400 z")}
        ${line(620, 520, 820, 520)}${soft("M380 620 h440 v40 H380 z")}`;
    case "cooler":
      return `${hx("M420 300 h360 v120 H420 z")}
        ${soft("M460 440 h80 v280 H460 z")}${soft("M660 440 h80 v280 H660 z")}
        ${hx("M400 720 h400 v80 H400 z")}
        ${accent("M560 480 h80 v160 H560 z")}
        ${soft("M500 280 a100 100 0 1 1 0.1 0")}`;
    case "fan":
      return `${hx("M360 360 h480 v480 H360 z")}
        ${soft("M600 600 m0 -160 a160 160 0 1 1 0.1 0 z")}
        ${accent("M600 600 m0 -40 a40 40 0 1 1 0.1 0 z")}
        ${[0, 60, 120, 180, 240, 300].map((deg) => {
          const r = (deg * Math.PI) / 180;
          const x2 = 600 + Math.cos(r) * 140;
          const y2 = 600 + Math.sin(r) * 140;
          return `<line x1="600" y1="600" x2="${x2}" y2="${y2}" stroke="${BODY_MID}" stroke-width="28" stroke-linecap="round" opacity="0.9"/>`;
        }).join("")}`;
    case "monitor":
      return `${hx("M260 300 h680 v420 H260 z")}
        ${soft("M300 340 h600 v340 H300 z")}${accent("M320 360 h560 v300 H320 z")}
        ${soft("M540 720 h120 v80 H540 z")}${hx("M420 800 h360 v40 H420 z")}`;
    case "keyboard":
      return `${hx("M240 480 h720 v240 H240 z")}
        ${[0, 1, 2, 3, 4].map((row) =>
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
            .map((col) => soft(`M${270 + col * 55} ${510 + row * 42} h45 v30 H${270 + col * 55} z`))
            .join(""),
        ).join("")}
        ${accent("M480 640 h240 v40 H480 z")}`;
    case "mouse":
      return `${hx("M480 360 c120 -40 200 40 200 200 0 160 -80 280 -200 280 -120 0 -200 -120 -200 -280 0 -160 80 -240 200 -200 z")}
        ${soft("M480 420 v120")}${line(480, 420, 480, 560)}
        ${accent("M460 440 h40 v60 H460 z")}`;
    case "headset":
      return `${soft("M360 420 c0 -140 80 -220 240 -220 s240 80 240 220")}
        ${hx("M340 420 h80 v220 H340 z")}${hx("M780 420 h80 v220 H780 z")}
        ${accent("M360 500 h40 v60 H360 z")}${soft("M500 280 h200 v40 H500 z")}`;
    case "speakers":
      return `${hx("M300 400 h200 v400 H300 z")}${hx("M700 360 h200 v440 H700 z")}
        ${accent("M360 520 a40 40 0 1 1 0.1 0")}${accent("M760 520 a50 50 0 1 1 0.1 0")}
        ${soft("M360 680 a30 30 0 1 1 0.1 0")}${soft("M760 700 a35 35 0 1 1 0.1 0")}`;
    case "mousepad":
      return `${hx("M260 420 h680 v320 H260 z")}
        ${soft("M300 460 h600 v240 H300 z")}${accent("M340 500 h80 v40 H340 z")}`;
    case "router":
      return `${hx("M320 560 h560 v160 H320 z")}
        ${soft("M360 600 h120 v80 H360 z")}${accent("M400 620 h40 v40 H400 z")}
        ${line(520, 620, 820, 620)}${soft("M400 420 h20 v140 H400 z")}${soft("M780 420 h20 v140 H780 z")}
        ${accent("M390 400 h40 v20 H390 z")}${accent("M770 400 h40 v20 H770 z")}`;
    case "switch":
      return `${hx("M260 480 h680 v200 H260 z")}
        ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => soft(`M${300 + i * 75} 520 h55 v80 H${300 + i * 75} z`)).join("")}
        ${accent("M300 640 h55 v20 H300 z")}`;
    case "cable":
      return `${soft("M300 600 C400 400 500 800 600 600 S800 400 900 600")}
        ${hx("M280 560 h60 v80 H280 z")}${hx("M860 560 h60 v80 H860 z")}${accent("M300 580 h20 v40 H300 z")}`;
    case "controller":
      return `${hx("M340 480 c40 -80 160 -100 260 -100 s220 20 260 100 c20 60 20 140 -40 180 -60 40 -140 20 -180 -20 -20 -20 -40 -20 -60 0 -40 40 -120 60 -180 20 -60 -40 -60 -120 -40 -180 z")}
        ${accent("M440 560 a28 28 0 1 1 0.1 0")}${accent("M700 560 a28 28 0 1 1 0.1 0")}
        ${soft("M560 540 h80 v40 H560 z")}${soft("M360 640 h80 v40 H360 z")}${soft("M760 640 h80 v40 H760 z")}`;
    case "chair":
      return `${hx("M420 320 h360 v80 H420 z")}
        ${soft("M460 400 h280 v200 H460 z")}${hx("M400 600 h400 v80 H400 z")}
        ${soft("M480 680 h40 v160 H480 z")}${soft("M680 680 h40 v160 H680 z")}
        ${accent("M560 440 h80 v120 H560 z")}${hx("M360 820 h480 v40 H360 z")}`;
    default:
      return hx("M400 400 h400 v400 H400 z");
  }
}

function productSvg(product, view) {
  const kind = shapeKind(product.category, product.sku);
  const title = truncate(product.name, view.detail ? 36 : 44);
  const brand = truncate(product.brand, 28);
  const shadowRy = view.side ? 28 : 42;
  const shadowRx = view.side ? 120 : 220;
  const sil = silhouette(kind, { side: !!view.side, detail: !!view.detail });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200" role="img" aria-label="${escapeXml(product.name)}">
  <defs>
    <linearGradient id="studio" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${WHITE}"/>
      <stop offset="55%" stop-color="#F5F7FA"/>
      <stop offset="100%" stop-color="${SOFT}"/>
    </linearGradient>
    <radialGradient id="shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${NAVY}" stop-opacity="0.22"/>
      <stop offset="70%" stop-color="${NAVY}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="${NAVY}" stop-opacity="0"/>
    </radialGradient>
    <filter id="softBlur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8"/>
    </filter>
  </defs>
  <rect width="1200" height="1200" fill="url(#studio)"/>
  <ellipse cx="600" cy="900" rx="${shadowRx}" ry="${shadowRy}" fill="url(#shadow)" filter="url(#softBlur)"/>
  <g transform="translate(${600 + view.ox} ${560 + view.oy}) scale(${view.scale}) translate(-600 -560)">
    ${sil}
  </g>
  <rect x="48" y="48" width="8" height="64" fill="${BLUE}"/>
  <text x="72" y="78" fill="${NAVY}" font-family="Georgia, 'Times New Roman', serif" font-size="28" font-weight="700" letter-spacing="3">${escapeXml(brand.toUpperCase())}</text>
  <text x="72" y="118" fill="${NAVY}" font-family="Segoe UI, system-ui, sans-serif" font-size="26" font-weight="600">${escapeXml(title)}</text>
  <text x="72" y="152" fill="${GREY}" font-family="Segoe UI, system-ui, sans-serif" font-size="18" letter-spacing="1.5">${escapeXml(product.sku)} · ${escapeXml(view.label)}</text>
  <text x="1120" y="1148" text-anchor="end" fill="${GREY}" font-family="Segoe UI, system-ui, sans-serif" font-size="14" letter-spacing="2">STRAVIX GEAR</text>
</svg>
`;
}

function categorySvg(slug, label, kind) {
  const sil = silhouette(kind, {});
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200" role="img" aria-label="${escapeXml(label)}">
  <defs>
    <linearGradient id="studio" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${WHITE}"/>
      <stop offset="60%" stop-color="#F3F6F9"/>
      <stop offset="100%" stop-color="${SOFT}"/>
    </linearGradient>
    <radialGradient id="shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${NAVY}" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="${NAVY}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="1200" fill="url(#studio)"/>
  <ellipse cx="600" cy="920" rx="240" ry="44" fill="url(#shadow)"/>
  <g transform="translate(600 540) scale(1.05) translate(-600 -560)">${sil}</g>
  <rect x="48" y="48" width="8" height="72" fill="${BLUE}"/>
  <text x="72" y="86" fill="${NAVY}" font-family="Georgia, 'Times New Roman', serif" font-size="36" font-weight="700">${escapeXml(label)}</text>
  <text x="72" y="128" fill="${GREY}" font-family="Segoe UI, system-ui, sans-serif" font-size="18" letter-spacing="2">STRAVIX GEAR · CATALOGUE</text>
</svg>
`;
}

const PARENT_CATS = [
  ["processors", "Processors", "cpu"],
  ["graphics-cards", "Graphics Cards", "gpu"],
  ["motherboards", "Motherboards", "motherboard"],
  ["memory-ram", "Memory", "ram"],
  ["storage", "Storage", "nvme"],
  ["power-supplies", "Power Supplies", "psu"],
  ["computer-cases", "Computer Cases", "case"],
  ["cooling-systems", "Cooling Systems", "cooler"],
  ["monitors", "Monitors", "monitor"],
  ["peripherals", "Peripherals", "keyboard"],
  ["networking", "Networking", "router"],
  ["complete-systems", "Complete Systems", "tower"],
  ["controllers", "Controllers", "controller"],
  ["gaming-chairs", "Gaming Chairs", "chair"],
];

/** Representative SKU per category slug for CAT_IMG fallbacks. */
function pickRepresentatives(products) {
  /** @type {Record<string, string>} */
  const map = {};
  const prefer = [
    ["intel-core", "CPU-012"], ["amd-ryzen", "CPU-015"], ["processors", "CPU-015"],
    ["nvidia-geforce", "GPU-014"], ["amd-radeon", "GPU-017"], ["graphics-cards", "GPU-014"],
    ["mb-atx", "MB-010"], ["mb-micro-atx", "MB-013"], ["mb-mini-itx", "MB-005"],
    ["motherboards", "MB-010"], ["mb-intel", "MB-010"], ["mb-amd", "MB-011"],
    ["ddr5", "RAM-001"], ["ddr4", "RAM-002"], ["desktop-ram", "RAM-003"], ["laptop-ram", "RAM-005"], ["memory-ram", "RAM-001"],
    ["nvme-ssd", "SSD-008"], ["sata-ssd", "SSD-003"], ["hdd", "HDD-001"], ["external-storage", "EXT-001"], ["storage", "SSD-008"],
    ["psu-550w", "PSU-003"], ["psu-650w", "PSU-005"], ["psu-750w", "PSU-001"], ["psu-850w", "PSU-002"], ["psu-1000w", "PSU-004"], ["power-supplies", "PSU-001"],
    ["case-atx", "CASE-002"], ["case-micro-atx", "CASE-004"], ["case-mini-itx", "CASE-003"], ["computer-cases", "CASE-002"],
    ["air-coolers", "COOL-001"], ["liquid-cooling", "COOL-003"], ["case-fans", "FAN-001"], ["cooling-systems", "COOL-001"],
    ["gaming-monitors", "MON-001"], ["professional-monitors", "MON-003"], ["office-monitors", "MON-004"], ["monitors", "MON-001"],
    ["keyboards", "PER-002"], ["mice", "PER-001"], ["headsets", "PER-016"], ["speakers", "PER-004"], ["mouse-pads", "PER-005"],
    ["controllers", "PER-013"], ["gaming-chairs", "PER-015"], ["peripherals", "PER-002"],
    ["routers", "NET-001"], ["switches", "NET-002"], ["access-points", "NET-003"], ["network-cables", "NET-004"], ["networking", "NET-001"],
    ["gaming-pcs", "SYS-009"], ["office-pcs", "SYS-002"], ["workstations", "SYS-003"], ["mini-pcs", "SYS-004"], ["complete-systems", "SYS-009"],
  ];
  const bySku = Object.fromEntries(products.map((p) => [p.sku, p]));
  for (const [slug, sku] of prefer) {
    if (bySku[sku]) map[slug] = sku;
  }
  for (const p of products) {
    if (!map[p.category]) map[p.category] = p.sku;
  }
  return map;
}

function main() {
  const products = parseProducts();
  mkdirSync(productsOut, { recursive: true });
  mkdirSync(catOut, { recursive: true });

  /** @type {Record<string, string[]>} */
  const manifest = {};
  let svgCount = 0;
  const errors = [];

  for (const product of products) {
    try {
      const dir = join(productsOut, product.sku);
      mkdirSync(dir, { recursive: true });
      const paths = [];
      for (const view of VIEWS) {
        const svg = productSvg(product, view);
        writeFileSync(join(dir, view.file), svg, "utf8");
        paths.push(`/images/products/${product.sku}/${view.file}`);
        svgCount++;
      }
      manifest[product.sku] = paths;
    } catch (err) {
      errors.push(`${product.sku}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  for (const [slug, label, kind] of PARENT_CATS) {
    try {
      writeFileSync(join(catOut, `${slug}.svg`), categorySvg(slug, label, kind), "utf8");
      svgCount++;
    } catch (err) {
      errors.push(`cat/${slug}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const reps = pickRepresentatives(products);
  writeFileSync(join(productsOut, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  writeFileSync(
    join(productsOut, "category-reps.json"),
    `${JSON.stringify(reps, null, 2)}\n`,
    "utf8",
  );

  console.log(`SKUs imaged: ${Object.keys(manifest).length}`);
  console.log(`SVG files written: ${svgCount}`);
  console.log(`Category SVGs: ${PARENT_CATS.length}`);
  console.log(`Manifest: public/images/products/manifest.json`);
  if (errors.length) {
    console.error("Errors:");
    for (const e of errors) console.error(" -", e);
    process.exitCode = 1;
  }
}

main();
