import "server-only";
import { randomBytes } from "crypto";

const globalForSecrets = globalThis as typeof globalThis & {
  __sgDevAuthSecret?: string;
  __sgDevFileSecret?: string;
  __sgSandboxWebhookSecret?: string;
};

const isProd = () => process.env.NODE_ENV === "production";

function resolveSecret(
  envName: string,
  cacheKey: "__sgDevAuthSecret" | "__sgDevFileSecret",
  minLength = 32,
): string {
  const value = process.env[envName]?.trim();
  if (value && value.length >= minLength) return value;

  if (isProd()) {
    throw new Error(
      `${envName} must be set to a random secret of at least ${minLength} characters in production.`,
    );
  }

  if (!globalForSecrets[cacheKey]) {
    globalForSecrets[cacheKey] = randomBytes(32).toString("hex");
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        `[security] ${envName} is missing or shorter than ${minLength} chars; generated an ephemeral dev secret for this process.`,
      );
    }
  }
  return globalForSecrets[cacheKey]!;
}

/** Secret used exclusively for signing and verifying session JWTs. */
export function getAuthSecret(): Uint8Array {
  return new TextEncoder().encode(resolveSecret("AUTH_SECRET", "__sgDevAuthSecret", 32));
}

/** Independent secret used exclusively for HMAC-signed private warranty file URLs. */
export function getFileSigningSecret(): string {
  const fileSecret = resolveSecret("FILE_SIGNING_SECRET", "__sgDevFileSecret", 32);
  const authRaw = process.env.AUTH_SECRET?.trim();
  if (isProd() && authRaw && fileSecret === authRaw) {
    throw new Error("FILE_SIGNING_SECRET must be independent from AUTH_SECRET in production.");
  }
  return fileSecret;
}

/** PayHere merchant secret, or an ephemeral CSPRNG secret for local sandbox simulation only. */
export function getPayHereSecret(): string {
  const merchantId = process.env.PAYHERE_MERCHANT_ID?.trim();
  const secret = process.env.PAYHERE_MERCHANT_SECRET?.trim();
  if (merchantId) {
    if (!secret || secret.length < 16) {
      throw new Error("PAYHERE_MERCHANT_SECRET must be set when PAYHERE_MERCHANT_ID is configured.");
    }
    return secret;
  }
  if (process.env.SANDBOX_WEBHOOK_SECRET?.trim()) {
    return process.env.SANDBOX_WEBHOOK_SECRET.trim();
  }
  if (!globalForSecrets.__sgSandboxWebhookSecret) {
    globalForSecrets.__sgSandboxWebhookSecret = randomBytes(32).toString("hex");
  }
  return globalForSecrets.__sgSandboxWebhookSecret;
}

export function getCronSecret(): string | null {
  const v = process.env.CRON_SECRET?.trim();
  return v && v.length >= 16 ? v : null;
}
