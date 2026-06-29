import "dotenv/config";

/**
 * Centralized, validated environment access. Throws at startup (not at
 * first use) if anything required is missing — fail fast instead of
 * crashing deep inside a request handler in production.
 */

function required(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === "") {
    throw new Error(`[env] Missing required environment variable: ${key}`);
  }
  return value;
}

function optional(key: string, fallback: string): string {
  const value = process.env[key];
  return value && value.trim() !== "" ? value : fallback;
}

export const env = {
  NODE_ENV: optional("NODE_ENV", "development"),
  PORT: Number(optional("PORT", "4000")),

  // --- Database (consumed by config/db.ts, fixed) -----------------------
  MONGODB_URI: required("MONGODB_URI"),

  // --- CORS ---------------------------------------------------------------
  // Comma-separated list, in case the frontend ever needs >1 allowed origin
  // (e.g. production domain + a preview deployment).
  ALLOWED_ORIGIN: required("ALLOWED_ORIGIN"),

  // --- Cloudflare R2 (presigned uploads) ----------------------------------
  R2_ACCOUNT_ID: required("R2_ACCOUNT_ID"),
  R2_ACCESS_KEY_ID: required("R2_ACCESS_KEY_ID"),
  R2_SECRET_ACCESS_KEY: required("R2_SECRET_ACCESS_KEY"),
  R2_BUCKET_NAME: required("R2_BUCKET_NAME"),
  R2_PUBLIC_URL: required("R2_PUBLIC_URL"),

  // --- Web3Forms (contact relay) ------------------------------------------
  WEB3FORMS_ACCESS_KEY: required("WEB3FORMS_ACCESS_KEY"),

  // --- GitHub stats proxy --------------------------------------------------
  GITHUB_TOKEN: required("GITHUB_TOKEN"),
  GITHUB_USERNAME: optional("GITHUB_USERNAME", "userrrrnn77"),
} as const;

export const isProduction = env.NODE_ENV === "production";
