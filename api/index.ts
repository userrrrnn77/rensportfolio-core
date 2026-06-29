import serverless from "serverless-http";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { app } from "../src/app.js";
import connectDB from "../src/config/db.js";

// serverless-http wraps the Express app once per cold start; the
// resulting handler is reused across warm invocations.
const handler = serverless(app);

/**
 * Vercel serverless function entrypoint. connectDB() is safe to call on
 * every invocation — db.ts caches the connection on the Node global, so
 * only the very first (cold-start) invocation actually opens a new
 * MongoDB connection; everything after reuses it.
 */

export default async function (req: VercelRequest, res: VercelResponse) {
  try {
    await connectDB();
    return handler(req as never, res as never);
  } catch (err) {
    console.error("STARTUP ERROR:", err); // ← akan muncul di Vercel function logs
    res.status(500).json({ error: (err as Error).message });
  }
}
