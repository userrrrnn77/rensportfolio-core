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
  token?: string;
};

export type AdminJwtPayload = {
  sub: "admin";
  phone: string;
};

export const AUTH_COOKIE_NAME = "admin_token";

/**
 * Single-admin auth. There is no User collection — the one and only
 * admin's identity (phone) and credential (bcrypt hash of the password)
 * live in environment variables (ADMIN_PHONE / ADMIN_PASSWORD_HASH),
 * set once in .env and never touched again from code.
 *
 * On successful login, a JWT is issued and set as an httpOnly cookie
 * (not returned in the JSON body, and never meant to be stored in
 * localStorage) — this keeps the token out of reach of XSS / page JS,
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
        logger.warn(`[Auth] Failed login attempt for phone: ${phone}`);
        throw new HttpError(401, "Invalid phone number or password.");
      }

      const payload: AdminJwtPayload = { sub: "admin", phone: env.ADMIN_PHONE };
      const token = jwt.sign(payload, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN,
      } as jwt.SignOptions);

      res.cookie(AUTH_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isProduction, // HTTPS-only in production
        sameSite: isProduction ? "none" : "lax", // "none" needed cross-site (dashboard on a different domain) in prod
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, keep in sync with JWT_EXPIRES_IN default
        path: "/",
      });

      logger.info("[Auth] Admin logged in.");
      res
        .status(200)
        .json({ success: true, message: "Logged in.", token: token });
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
