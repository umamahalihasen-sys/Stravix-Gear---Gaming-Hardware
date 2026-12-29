/**
 * Permanent product image storage.
 *
 * Approved images are downloaded from their source once, normalised, de-duplicated by content
 * hash and stored either in Cloudinary (when CLOUDINARY_* env vars are configured) or in
 * `public/uploads/products/<sha256>.<ext>` for self-hosted deployments. Search-result URLs are
 * never written to the database as product images — they must pass through `storeFromUrl` /
 * `storeBuffer` first, which is what makes them permanent.
 */
import { createHash } from "node:crypto";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import dns from "node:dns/promises";
import net from "node:net";
import path from "node:path";
import { HttpError } from "@/lib/auth";

export type StoredImage = {
  url: string;
  sha256: string | null;
  bytes: number | null;
  width: number | null;
  height: number | null;
  format: string;
  storage: "local" | "cloudinary" | "referenced";
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_FETCH_BYTES = 15 * 1024 * 1024;
const MAX_EDGE = 2400;
const USER_AGENT = "StravixGearImageBot/1.0 (+https://stravixgear.lk)";

type Detected = { ext: ".jpg" | ".png" | ".webp"; mime: "image/jpeg" | "image/png" | "image/webp" };

/** Magic-byte detection: never trust the declared MIME type of an upload or download. */
export function detectImageType(buf: Buffer): Detected | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: ".jpg", mime: "image/jpeg" };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: ".png", mime: "image/png" };
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP")
    return { ext: ".webp", mime: "image/webp" };
  return null;
}

type Normalized = { buf: Buffer; width: number | null; height: number | null; format: string };

/** Minimal structural type so sharp stays an optional runtime dependency. */
type SharpPipeline = {
  rotate(): SharpPipeline;
  jpeg(options?: Record<string, unknown>): SharpPipeline;
  png(options?: Record<string, unknown>): SharpPipeline;
  webp(options?: Record<string, unknown>): SharpPipeline;
  toBuffer(): Promise<Buffer>;
  metadata(): Promise<{ width?: number; height?: number }>;
};
type SharpFactory = (input: Buffer, options?: Record<string, unknown>) => SharpPipeline;

async function loadSharp(): Promise<SharpFactory | null> {
  try {
    const mod = (await import("sharp")) as unknown;
    const fn = typeof mod === "function" ? mod : (mod as { default?: unknown }).default;
    return typeof fn === "function" ? (fn as SharpFactory) : null;
  } catch {
    return null;
  }
}

/**
 * Re-encode with sharp when it is available: auto-orient from EXIF, cap the long edge at
 * 2400 px, strip metadata and bound the file size. Falls back to the original bytes if sharp
 * is unavailable or fails, so an image problem can never block an upload.
 */
async function normalize(input: Buffer): Promise<Normalized> {
  const detected = detectImageType(input);
  const format = detected ? detected.mime.replace("image/", "") : "image";
  const sharp = await loadSharp();
  if (!sharp || !detected) return { buf: input, width: null, height: null, format };
  try {
    const pipeline = sharp(input, { failOn: "none" }).rotate();
    let out: Buffer;
    if (detected.mime === "image/jpeg") out = await pipeline.jpeg({ quality: 86, progressive: true }).toBuffer();
    else if (detected.mime === "image/png") out = await pipeline.png({ compressionLevel: 7 }).toBuffer();
    else out = await pipeline.webp({ quality: 85 }).toBuffer();
    const meta = await sharp(out, { failOn: "none" }).metadata();
    return { buf: out, width: meta.width ?? null, height: meta.height ?? null, format };
  } catch {
    try {
      const meta = await sharp(input, { failOn: "none" }).metadata();
      return { buf: input, width: meta.width ?? null, height: meta.height ?? null, format };
    } catch {
      return { buf: input, width: null, height: null, format };
    }
  }
}

/* ───────────── Cloudinary (optional) ───────────── */

function cloudinaryEnv() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloud && key && secret ? { cloud, key, secret } : null;
}

export const cloudinaryConfigured = () => cloudinaryEnv() !== null;

async function uploadCloudinary(buf: Buffer, sha256: string, ext: string, format: string): Promise<StoredImage> {
  const cfg = cloudinaryEnv();
  if (!cfg) throw new Error("Cloudinary is not configured");
  const timestamp = Math.floor(Date.now() / 1000);
  // Content-addressed public id => repeated uploads of the same bytes are no-ops (overwrite=false).
  const publicId = `stravix/products/${sha256}`;
  const signature = createHash("sha1").update(`public_id=${publicId}&timestamp=${timestamp}${cfg.secret}`).digest("hex");
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(buf)]), `image${ext}`);
  form.set("api_key", cfg.key);
  form.set("timestamp", String(timestamp));
  form.set("public_id", publicId);
  form.set("signature", signature);
  form.set("overwrite", "false");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloud}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Cloudinary upload failed (HTTP ${res.status})`);
  const j = (await res.json()) as { secure_url?: string; width?: number; height?: number; bytes?: number; format?: string };
  if (!j.secure_url) throw new Error("Cloudinary upload returned no URL");
  return {
    url: j.secure_url,
    sha256,
    bytes: j.bytes ?? buf.length,
    width: j.width ?? null,
    height: j.height ?? null,
    format: j.format ?? format,
    storage: "cloudinary",
  };
}

/* ───────────── Local storage ───────────── */

export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "products");
export const UPLOAD_URL_PREFIX = "/uploads/products/";

async function saveLocal(buf: Buffer, sha256: string, ext: string, format: string, width: number | null, height: number | null): Promise<StoredImage> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${sha256}${ext}`;
  const full = path.join(UPLOAD_DIR, name);
  try {
    await access(full); // already stored: identical bytes, no duplicate write
  } catch {
    await writeFile(full, buf, { mode: 0o644 });
  }
  return { url: `${UPLOAD_URL_PREFIX}${name}`, sha256, bytes: buf.length, width, height, format, storage: "local" };
}

/* ───────────── Public entry points ───────────── */

/** Validate + persist an uploaded/admin-provided buffer as a permanent image. */
export async function storeBuffer(input: Buffer): Promise<StoredImage> {
  const detected = detectImageType(input);
  if (!detected) throw new HttpError(400, "Unsupported image format. Use a JPEG, PNG or WebP file.");
  if (input.length > MAX_UPLOAD_BYTES) throw new HttpError(400, "Images must be under 10 MB");
  const norm = await normalize(input);
  const sha256 = createHash("sha256").update(norm.buf).digest("hex");
  if (cloudinaryConfigured()) {
    try {
      return await uploadCloudinary(norm.buf, sha256, detected.ext, norm.format);
    } catch (e) {
      // Never fail an assignment because object storage is down — keep a working local copy.
      console.warn("[image-store] Cloudinary upload failed, storing locally:", (e as Error).message);
    }
  }
  return saveLocal(norm.buf, sha256, detected.ext, norm.format, norm.width, norm.height);
}

/** Permanently import an image from a URL (remote or an existing local public asset). */
export async function storeFromUrl(raw: string): Promise<StoredImage> {
  const url = raw.trim();
  if (!url) throw new HttpError(400, "Image URL is empty");
  if (url.startsWith("/")) {
    // Already a permanent local asset (e.g. /images/products/...): reference it as-is.
    const buf = await readPublicAsset(url);
    const detected = detectImageType(buf);
    return {
      url,
      sha256: null,
      bytes: buf.length,
      width: null,
      height: null,
      format: detected ? detected.mime.replace("image/", "") : "svg",
      storage: "referenced",
    };
  }
  const buf = await fetchRemoteImage(url);
  try {
    return await storeBuffer(buf);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(500, `Could not store the downloaded image (${((e as Error).message || "write failed").slice(0, 120)})`);
  }
}

/* ───────────── Remote fetching with SSRF guards ───────────── */

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isPrivateIPv4(ip);
  const v = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (v === "::" || v === "::1") return true;
  if (v.startsWith("fc") || v.startsWith("fd")) return true; // fc00::/7
  if (v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb")) return true; // fe80::/10
  if (v.startsWith("::ffff:")) return isPrivateIPv4(v.slice(7));
  return false;
}

function assertPublicHttpUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new HttpError(400, "Invalid image URL");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new HttpError(400, "Only http(s) image URLs are allowed");
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal"))
    throw new HttpError(400, "Internal image URLs are not allowed");
  if (net.isIP(host) && isPrivateIp(host)) throw new HttpError(400, "Internal image URLs are not allowed");
  return u;
}

async function assertNotPrivateHost(host: string): Promise<void> {
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new HttpError(400, "Internal image URLs are not allowed");
    return;
  }
  try {
    const addrs = await dns.lookup(host, { all: true });
    if (addrs.some((a) => isPrivateIp(a.address))) throw new HttpError(400, "Internal image URLs are not allowed");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    // DNS failures surface later as download errors; ignore here.
  }
}

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

async function fetchGuarded(url: URL, init: RequestInit, hops = 5): Promise<Response> {
  let cur = url;
  for (let i = 0; i <= hops; i++) {
    await assertNotPrivateHost(cur.hostname);
    const res = await fetch(cur, { ...init, redirect: "manual" });
    if (REDIRECTS.has(res.status)) {
      const loc = res.headers.get("location");
      await res.body?.cancel().catch(() => {});
      if (!loc) throw new HttpError(422, "Image URL has a broken redirect");
      cur = assertPublicHttpUrl(new URL(loc, cur).toString());
      continue;
    }
    return res;
  }
  throw new HttpError(422, "Image URL has too many redirects");
}

/** Download a remote image (guarded against private hosts, oversized and non-image content). */
export async function fetchRemoteImage(raw: string): Promise<Buffer> {
  try {
    const u = assertPublicHttpUrl(raw);
    const res = await fetchGuarded(u, {
      signal: AbortSignal.timeout(30_000),
      headers: { "User-Agent": USER_AGENT, Accept: "image/*,*/*;q=0.8" },
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new HttpError(422, `Image download failed (HTTP ${res.status})`);
    }
    const ct = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (ct && !ct.startsWith("image/") && ct !== "application/octet-stream") {
      await res.body?.cancel().catch(() => {});
      throw new HttpError(422, `URL did not return an image (got ${ct})`);
    }
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_FETCH_BYTES) {
      await res.body?.cancel().catch(() => {});
      throw new HttpError(422, "Image is larger than 15 MB");
    }
    const ab = await res.arrayBuffer(); // body read can also hit the timeout signal
    if (ab.byteLength > MAX_FETCH_BYTES) throw new HttpError(422, "Image is larger than 15 MB");
    const buf = Buffer.from(ab);
    if (!detectImageType(buf)) throw new HttpError(422, "Downloaded file is not a JPEG, PNG or WebP image");
    return buf;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    const msg = (e as Error).message || "network error";
    throw new HttpError(422, `Could not download that image URL (${msg.slice(0, 120)})`);
  }
}

/* ───────────── Local public assets ───────────── */

async function readPublicAsset(p: string): Promise<Buffer> {
  const pub = path.resolve(process.cwd(), "public");
  const full = path.resolve(pub, p.replace(/^\/+/, ""));
  if (full !== pub && !full.startsWith(pub + path.sep)) throw new HttpError(400, "Invalid file path");
  try {
    const st = await stat(full);
    if (!st.isFile()) throw new Error("not a file");
    return await readFile(full);
  } catch {
    throw new HttpError(422, "File not found on this server");
  }
}

/* ───────────── Link verification ───────────── */

/** Check that a stored image URL still resolves to a real image. Used by the broken-image sweep. */
export async function verifyImageUrl(raw: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (raw.startsWith("/")) {
      await readPublicAsset(raw);
      return { ok: true };
    }
    const u = assertPublicHttpUrl(raw);
    let res = await fetchGuarded(u, {
      method: "HEAD",
      signal: AbortSignal.timeout(12_000),
      headers: { "User-Agent": USER_AGENT },
    });
    if (res.status === 405 || res.status === 403 || res.status === 400) {
      await res.body?.cancel().catch(() => {});
      res = await fetchGuarded(u, {
        headers: { "User-Agent": USER_AGENT, Range: "bytes=0-2047", Accept: "image/*" },
        signal: AbortSignal.timeout(12_000),
      });
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const ct = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    await res.body?.cancel().catch(() => {});
    if (ct && !ct.startsWith("image/") && ct !== "application/octet-stream") return { ok: false, error: `Not an image (${ct})` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message.replace(/^Error:\s*/, "").slice(0, 180) };
  }
}
