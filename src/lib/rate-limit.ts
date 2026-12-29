import "server-only";

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, number[]>();
let lastSweep = Date.now();

function sweep(now: number, maxWindowMs: number) {
  if (now - lastSweep < 60_000 && buckets.size < MAX_BUCKETS) return;
  lastSweep = now;
  for (const [key, timestamps] of buckets.entries()) {
    const fresh = timestamps.filter((t) => now - t < maxWindowMs);
    if (fresh.length === 0) buckets.delete(key);
    else buckets.set(key, fresh);
  }
  if (buckets.size >= MAX_BUCKETS) {
    const overflow = buckets.size - Math.floor(MAX_BUCKETS * 0.8);
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      if (++removed >= overflow) break;
    }
  }
}

function inMemoryLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now, Math.max(windowMs, 3_600_000));
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    buckets.set(key, arr);
    return false;
  }
  arr.push(now);
  buckets.set(key, arr);
  return true;
}

/**
 * Shared rate limiter.
 * Uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 * are configured; falls back to a bounded in-memory sliding-window limiter.
 */
export async function checkRateLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (url && token) {
    try {
      const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
      const redisKey = `sg:rl:${key}`;
      const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["EXPIRE", redisKey, windowSec, "NX"],
        ]),
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 0);
        return count <= max;
      }
    } catch {
      // Fall through to bounded in-memory limiter if Redis is transiently unreachable.
    }
  }

  return inMemoryLimit(key, max, windowMs);
}

export function getClientIp(headers: Headers): string {
  const trustProxy = process.env.TRUST_PROXY === "true";
  if (!trustProxy) {
    return headers.get("x-real-ip")?.trim() || "local";
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xff = headers.get("x-forwarded-for");
  if (!xff) return "local";
  const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
  // Use the rightmost entry added by the immediate trusted reverse proxy.
  return parts[parts.length - 1] ?? "local";
}
