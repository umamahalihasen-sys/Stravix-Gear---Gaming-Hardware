/**
 * Generates all PWA/app icons from one SVG master (Stravix Gear branding).
 * Run: node scripts/gen-icons.mjs   (uses sharp from node_modules)
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "icons");
mkdirSync(out, { recursive: true });

const BG = "#090B12";
const NEON_A = "#00D6FF";
const NEON_B = "#8B5CF6";

/** Master artwork. `fullBleed` = maskable variant (no rounded corners, content inside safe zone). */
const svg = ({ rounded = true, scale = 1 } = {}) => `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="neon" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${NEON_A}"/><stop offset="1" stop-color="${NEON_B}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.82" cy="0.12" r="0.95">
      <stop offset="0" stop-color="${NEON_B}" stop-opacity="0.5"/>
      <stop offset="1" stop-color="${NEON_B}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="0.1" cy="0.95" r="0.8">
      <stop offset="0" stop-color="${NEON_A}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${NEON_A}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ""} fill="${BG}"/>
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ""} fill="url(#glow)"/>
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ""} fill="url(#glow2)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <rect x="26" y="26" width="460" height="460" rx="96" fill="none" stroke="url(#neon)" stroke-width="9" opacity="0.85"/>
    <path d="M306 78 L146 300 h76 l-22 134 166 -236 h-80 z" fill="url(#neon)"/>
    <path d="M306 78 L146 300 h76 l-22 134 166 -236 h-80 z" fill="none" stroke="${BG}" stroke-width="6" stroke-linejoin="round" opacity="0.35"/>
  </g>
</svg>`;

const plain = svg({ rounded: true, scale: 1 });
const maskable = svg({ rounded: false, scale: 0.68 });

async function png(svgStr, size, file) {
  await sharp(Buffer.from(svgStr)).resize(size, size).png({ compressionLevel: 9 }).toFile(join(out, file));
  console.log("wrote", file);
}

await png(plain, 192, "icon-192.png");
await png(plain, 512, "icon-512.png");
await png(plain, 32, "icon-32.png");
await png(maskable, 512, "maskable-512.png");
await png(maskable, 192, "maskable-192.png");

// Apple touch icon: opaque, full-bleed (iOS rounds it itself)
const apple = svg({ rounded: false, scale: 0.78 });
await sharp(Buffer.from(apple))
  .resize(180, 180)
  .flatten({ background: BG })
  .png({ compressionLevel: 9 })
  .toFile(join(out, "apple-touch-icon.png"));
console.log("wrote apple-touch-icon.png");

// Favicon: real multi-size .ico with embedded PNGs (16 + 32 + 48)
const sizes = [16, 32, 48];
const pngs = [];
for (const s of sizes) {
  pngs.push(await sharp(Buffer.from(plain)).resize(s, s).png().toBuffer());
}
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(sizes.length, 4);
let offset = 6 + 16 * sizes.length;
const entries = [];
pngs.forEach((data, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(sizes[i] === 48 ? 0 : sizes[i], 0); // width (0 = 256)
  e.writeUInt8(sizes[i] === 48 ? 0 : sizes[i], 1); // height
  e.writeUInt8(0, 2); // palette
  e.writeUInt8(0, 3); // reserved
  e.writeUInt16LE(1, 4); // color planes
  e.writeUInt16LE(32, 6); // bits per pixel
  e.writeUInt32LE(data.length, 8);
  e.writeUInt32LE(offset, 12);
  entries.push(e);
  offset += data.length;
});
writeFileSync(join(root, "public", "favicon.ico"), Buffer.concat([header, ...entries, ...pngs]));
console.log("wrote favicon.ico");

// Verify outputs
for (const f of ["icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png", "icon-32.png"]) {
  const meta = await sharp(join(out, f)).metadata();
  console.log(`verify ${f}: ${meta.width}x${meta.height} ${meta.format}`);
}
console.log("favicon.ico bytes:", readFileSync(join(root, "public", "favicon.ico")).length);
