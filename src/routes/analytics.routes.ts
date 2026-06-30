import { Router } from "express";
import { AnalyticsController } from "../controllers/analytics/AnalyticsController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

router.post("/hit", AnalyticsController.trackHit);
router.get("/stats", AnalyticsController.getStats);

export default router;
