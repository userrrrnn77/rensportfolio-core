import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";
import {
  AUTH_COOKIE_NAME,
  type AdminJwtPayload,
} from "../controllers/auth/AuthController.js";

/**
 * Gatekeeper for every admin-only route (project writes, contact-message
 * reads, etc). Reads the httpOnly JWT cookie set by AuthController.login,
 * verifies it, and attaches the decoded payload to req.admin.
 *
 * Mounted per-route/router (not globally in app.ts) so public endpoints
 * like POST /api/contact and GET /api/projects stay untouched.
 */
export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : req.cookies[AUTH_COOKIE_NAME];

    if (!token) {
      throw new HttpError(401, "Not authenticated.");
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as AdminJwtPayload;
    req.admin = decoded;
    next();
  } catch {
    // Covers both "no cookie" (thrown above) and jwt.verify failures
    // (expired / tampered / wrong secret) — all of these are just
    // "not authenticated" from the client's point of view.
    next(new HttpError(401, "Not authenticated."));
  }
}
