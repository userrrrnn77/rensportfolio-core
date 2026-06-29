import { Router } from "express";
import { ProjectReadController } from "../controllers/project/ProjectReadController.js";
import { ProjectWriteController } from "../controllers/project/ProjectWriteController.js";

const router = Router();

router.get("/", ProjectReadController.list);
router.get("/:slug", ProjectReadController.getBySlug);
router.post("/", ProjectWriteController.create);
router.patch("/:slug", ProjectWriteController.update);
router.delete("/:slug", ProjectWriteController.remove);

export default router;
