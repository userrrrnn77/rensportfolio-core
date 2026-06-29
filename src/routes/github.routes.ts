import { Router } from "express";
import { GitHubStatsController } from "../controllers/github/GitHubStatsController.js";
import { GitHubContributionsController } from "../controllers/github/GitHubContributionsController.js";

const router = Router();

router.get("/stats", GitHubStatsController.getStats);
router.get("/contributions", GitHubContributionsController.getContributions);

export default router;
