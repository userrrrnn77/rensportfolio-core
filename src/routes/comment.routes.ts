import { Router } from "express";
import { CommentReadController } from "../controllers/comment/CommentReadController.js";
import { CommentWriteController } from "../controllers/comment/CommentWriteController.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

router.get("/", CommentReadController.list);
router.post("/", CommentWriteController.create);
router.patch("/:id", CommentWriteController.update);
router.delete("/:id", CommentWriteController.remove);

// Dashboard-only: requireAuth verifies the admin JWT before this ever
// reaches the controller. Distinct path (not reusing POST /:id/reply for
// guests) so the admin path can never be hit by a guest with a forged
// guestId — auth is the only gate here, there's no guestId in the body.
router.post(
  "/:id/admin-reply",
  requireAuth,
  CommentWriteController.replyAsAdmin,
);

// Dashboard-only: delete *any* comment/thread, no ownership check — only
// requireAuth gates this. Distinct path from DELETE /:id so the public
// guestId-owned delete keeps working unchanged for guests.
router.delete("/:id/admin", requireAuth, CommentWriteController.removeAsAdmin);

export default router;
