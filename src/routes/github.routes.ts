import { Router } from "express";
import { GitHubStatsController } from "../controllers/github/GitHubStatsController.js";

const router = Router();

router.get("/stats", GitHubStatsController.getStats);

export default router;
