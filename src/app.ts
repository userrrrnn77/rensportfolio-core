import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { HttpError } from "./utils/http-error.js";

import commentRoutes from "./routes/comment.routes.js";
import projectRoutes from "./routes/project.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import githubRoutes from "./routes/github.routes.js";
import authRoutes from "./routes/auth.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";

export const app = express();

// --- Core middleware -------------------------------------------------------

const ALLOWED_ORIGIN_VAR = [
  env.ALLOWED_ORIGIN,
  env.ALLOWED_ORIGIN_ADMIN,
  env.ALLOWED_ORIGIN_CLIENT,
  env.ALLOWED_ORIGIN_DEV_ADMIN,
  env.ALLOWED_ORIGIN_DEV_CLIENT,
  env.ALLOWED_ORIGIN_CUSTOM_DOMAIN,
  env.ALLOWED_ORIGIN_CUSTOM_DOMAIN_WWW,
].map((url) => url.trim().replace(/\/$/, ""));

app.use(
  cors({
    origin: function (origin, callback) {
      // 1. Kalau request gak punya origin (kayak dari Postman, sitemap crawler, atau server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      // 2. Cek apakah origin request masuk ada di dalam array steril kita
      if (ALLOWED_ORIGIN_VAR.indexOf(origin) !== -1) {
        // Berikan izin penuh secara dinamis khusus untuk origin yang meminta saat itu juga
        return callback(null, true);
      } else {
        return callback(new Error("Blocked by CORS kasta tertinggi, Bre!"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  }),
);

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use(express.json());

app.use(cookieParser());

// Lightweight request log — pino, not morgan (per the stack constraint).
app.use((req: Request, _res: Response, next: NextFunction) => {
  logger.debug(`${req.method} ${req.path}`);
  next();
});

// --- Routes -----------------------------------------------------------------

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/github", githubRoutes);
app.use("/api/analytics", analyticsRoutes);

app.options("*", cors());

// --- 404 fallback -------------------------------------------------------

app.use((req: Request, res: Response) => {
  res
    .status(404)
    .json({ message: `Route not found: ${req.method} ${req.path}` });
});

// --- Centralized error handler ----------------------------------------------
// Controllers throw HttpError for expected failures (validation, not
// found, forbidden, conflict) and call next(error) — this is the single
// place that turns those into the right status code. Anything that
// isn't an HttpError is treated as unexpected and logged at error level
// with a generic 500 returned (never leak internals to the client).
app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message });
    return;
  }

  const message = error instanceof Error ? error.message : "Unknown error";
  logger.error(`[Unhandled] ${req.method} ${req.path} — ${message}`);
  res.status(500).json({ message: "Internal server error." });
});
