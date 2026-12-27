import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env, isProduction } from "../../config/env.js";
import { HttpError } from "../../utils/http-error.js";
import { logger } from "../../utils/logger.js";

type LoginRequestBody = {
  phone: string;
  password: string;
};

type AuthResponseBody = {
  success: boolean;
  message: string;
};

export type AdminJwtPayload = {
  sub: "admin";
  phone: string;
};

export const AUTH_COOKIE_NAME = "admin_token";

// --- Failed-login rate limit -------------------------------------------
// In-memory, per IP + phone: 5 failed attempts inside 15 minutes locks
// further attempts until the window passes. NOTE: this state lives in
// the process, so on serverless (Vercel) each instance counts
// separately and cold starts reset it — it slows guessing down, it is
// not a hard guarantee. Move to a shared store if that ever matters.
const MAX_FAILED_ATTEMPTS = 5;
const FAILED_WINDOW_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, { count: number; windowStart: number }>();

function failedKey(req: Pick<Request, "ip">, phone: string): string {
  return `${req.ip ?? "unknown"}:${phone.trim()}`;
}

function isRateLimited(key: string): boolean {
  const entry = failedAttempts.get(key);
  if (!entry) return false;
  if (Date.now() - entry.windowStart > FAILED_WINDOW_MS) {
    failedAttempts.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || now - entry.windowStart > FAILED_WINDOW_MS) {
    failedAttempts.set(key, { count: 1, windowStart: now });
  } else {
    entry.count += 1;
  }
}

/**
 * Single-admin auth. There is no User collection — the one and only
 * admin's identity (phone) and credential (bcrypt hash of the password)
 * live in environment variables (ADMIN_PHONE / ADMIN_PASSWORD_HASH),
 * set once in .env and never touched again from code.
 *
 * On successful login, a JWT is issued and set as an httpOnly cookie
 * (not returned in the JSON body, and never meant to be stored in
 * browser storage) — this keeps the token out of reach of XSS / page JS,
 * unlike a token the frontend would have to store itself.
 */
export class AuthController {
  /** POST /api/auth/login (public) */
  static async login(
    req: Request<unknown, AuthResponseBody, LoginRequestBody>,
    res: Response<AuthResponseBody>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { phone, password } = req.body;

      if (!phone?.trim() || !password) {
        throw new HttpError(400, "phone and password are required.");
      }

      const key = failedKey(req, phone);
      if (isRateLimited(key)) {
        logger.warn("[Auth] Login rate limit hit.");
        throw new HttpError(
          429,
          "Too many failed login attempts. Try again later.",
        );
      }

      // Constant-shape comparison: always run bcrypt.compare even if the
      // phone doesn't match, so a wrong-phone request and a
      // wrong-password request take roughly the same amount of time.
      // This avoids leaking "phone exists / doesn't exist" via timing.
      const phoneMatches = phone.trim() === env.ADMIN_PHONE;
      const passwordMatches = await bcrypt.compare(
        password,
        env.ADMIN_PASSWORD,
      );

      if (!phoneMatches || !passwordMatches) {
        recordFailedAttempt(key);
        // Never log the full phone number.
        logger.warn("[Auth] Failed login attempt.");
        throw new HttpError(401, "Invalid phone number or password.");
      }

      failedAttempts.delete(key);

      const payload: AdminJwtPayload = { sub: "admin", phone: env.ADMIN_PHONE };
      const token = jwt.sign(payload, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN,
      } as jwt.SignOptions);

      res.cookie(AUTH_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/",
      });

      logger.info("[Auth] Admin logged in.");
      // Token travels only in the httpOnly cookie above — never in JSON.
      res.status(200).json({ success: true, message: "Logged in." });
    } catch (error) {
      next(error);
    }
  }

  /** POST /api/auth/logout */
  static async logout(
    _req: Request,
    res: Response<AuthResponseBody>,
    next: NextFunction,
  ): Promise<void> {
    try {
      res.clearCookie(AUTH_COOKIE_NAME, {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        path: "/",
      });
      res.status(200).json({ success: true, message: "Logged out." });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/auth/me (behind requireAuth)
   * Lets the dashboard check "am I still logged in?" on page load,
   * instead of guessing from cookie presence alone.
   */
  static async me(
    req: Request,
    res: Response<{ phone: string }>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const admin = req.admin;
      if (!admin) {
        throw new HttpError(401, "Not authenticated.");
      }
      res.status(200).json({ phone: admin.phone });
    } catch (error) {
      next(error);
    }
  }
}
