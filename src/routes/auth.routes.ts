import { Router } from "express";
import { AuthController } from "../controllers/auth/AuthController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

router.post("/login", AuthController.login);
router.post("/logout", AuthController.logout);
router.get("/me", requireAuth, AuthController.me);

export default router;
