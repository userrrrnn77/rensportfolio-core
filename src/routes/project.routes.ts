import { Router } from "express";
import { ProjectReadController } from "../controllers/project/ProjectReadController.js";
import { ProjectWriteController } from "../controllers/project/ProjectWriteController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Admin-only reads — the dashboard needs internal (private) projects too.
// Registered BEFORE "/:slug" so "admin" is never captured as a slug.
router.get("/admin", requireAuth, ProjectReadController.adminList);
router.get("/admin/:slug", requireAuth, ProjectReadController.adminGetBySlug);

// Public — the portfolio site reads project data. Only public projects
// are returned; internal projects are invisible here.
router.get("/", ProjectReadController.list);
router.get("/:slug", ProjectReadController.getBySlug);

// Admin-only — mutations come from the dashboard.
router.post("/", requireAuth, ProjectWriteController.create);
router.patch("/:slug", requireAuth, ProjectWriteController.update);
router.delete("/:slug", requireAuth, ProjectWriteController.remove);

export default router;
