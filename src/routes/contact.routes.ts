import { Router } from "express";
import { ContactController } from "../controllers/contact/ContactController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Public — the contact form on the portfolio site itself.
router.post("/", ContactController.send);

// Admin-only — the dashboard reads/manages persisted submissions here.
router.get("/", requireAuth, ContactController.list);
router.patch("/:id/read", requireAuth, ContactController.markRead);
router.delete("/:id", requireAuth, ContactController.remove);

export default router;
