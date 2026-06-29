import type { AdminJwtPayload } from "../controllers/auth/AuthController.js";

declare global {
  namespace Express {
    interface Request {
      admin?: AdminJwtPayload;
    }
  }
}

export {};
