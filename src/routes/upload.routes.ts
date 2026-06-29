import { Router } from "express";
import { PresignController } from "../controllers/upload/PresignController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Admin-only — only the dashboard generates presigned upload URLs.
router.post("/presign", requireAuth, PresignController.create);

export default router;
