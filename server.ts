// server.ts

import "dotenv/config"
import { app } from "./src/app.js";
import connectDB from "./src/config/db.js";
import { env } from "./src/config/env.js";
import { logger } from "./src/utils/logger.js";

async function start(): Promise<void> {
  await connectDB();

  app.listen(env.PORT, () => {
    logger.info(`[Server] Listening on http://localhost:${env.PORT}`);
  });
}

start().catch((error) => {
  logger.error(`[Server] Failed to start: ${(error as Error).message}`);
  process.exit(1);
});
