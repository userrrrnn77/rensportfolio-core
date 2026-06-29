import { Router } from "express";
import { ProjectReadController } from "../controllers/project/ProjectReadController.js";
import { ProjectWriteController } from "../controllers/project/ProjectWriteController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Public — the portfolio site reads project data.
router.get("/", ProjectReadController.list);
router.get("/:slug", ProjectReadController.getBySlug);

// Admin-only — mutations come from the dashboard.
router.post("/", requireAuth, ProjectWriteController.create);
router.patch("/:slug", requireAuth, ProjectWriteController.update);
router.delete("/:slug", requireAuth, ProjectWriteController.remove);

export default router;
