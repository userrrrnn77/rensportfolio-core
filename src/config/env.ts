import "dotenv/config";
import bcrypt from "bcryptjs";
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
  ALLOWED_ORIGIN_ADMIN: required("ALLOWED_ORIGIN_ADMIN"),
  ALLOWED_ORIGIN_CLIENT: required("ALLOWED_ORIGIN_CLIENT"),
  ALLOWED_ORIGIN_DEV_ADMIN: required("ALLOWED_ORIGIN_DEV_ADMIN"),
  ALLOWED_ORIGIN_DEV_CLIENT: required("ALLOWED_ORIGIN_DEV_CLIENT"),
  ALLOWED_ORIGIN_CUSTOM_DOMAIN: required("ALLOWED_ORIGIN_CUSTOM_DOMAIN"),
  ALLOWED_ORIGIN_CUSTOM_DOMAIN_WWW: required(
    "ALLOWED_ORIGIN_CUSTOM_DOMAIN_WWW",
  ),

  // ayo bre anjir

  // --- Cloudflare R2 (presigned uploads) ----------------------------------
  R2_ACCOUNT_ID: required("R2_ACCOUNT_ID"),
  R2_ACCESS_KEY_ID: required("R2_ACCESS_KEY_ID"),
  R2_SECRET_ACCESS_KEY: required("R2_SECRET_ACCESS_KEY"),
  R2_BUCKET_NAME: required("R2_BUCKET_NAME"),
  R2_PUBLIC_URL: required("R2_PUBLIC_URL"),

  // --- Web3Forms (contact relay) ------------------------------------------
  WEB3FORMS_ACCESS_KEY: required("WEB3FORMS_ACCESS_KEY"),
  RESEND_API_KEY: required("RESEND_API_KEY"),
  CONTACT_EMAIL: required("CONTACT_EMAIL"),

  // --- GitHub stats proxy --------------------------------------------------
  GITHUB_TOKEN: required("GITHUB_TOKEN"),
  GITHUB_USERNAME: optional("GITHUB_USERNAME", "userrrrnn77"),

  // --- Admin auth (single admin, credentials live only in .env — no User
  // collection in the DB) -----------------------------------------------
  ADMIN_PHONE: required("ADMIN_PHONE"),
  // bcrypt hash, NOT a plaintext password. Generate with:
  //   node -e "console.log(require('bcryptjs').hashSync('your-password', 10))"
  ADMIN_PASSWORD: bcrypt.hashSync(required("ADMIN_PASSWORD"), 10),
  JWT_SECRET: required("JWT_SECRET"),
  JWT_EXPIRES_IN: optional("JWT_EXPIRES_IN", "7d"),
} as const;

export const isProduction = env.NODE_ENV === "production";
