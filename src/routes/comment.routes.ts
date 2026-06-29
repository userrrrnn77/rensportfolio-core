import { Router } from "express";
import { CommentReadController } from "../controllers/comment/CommentReadController.js";
import { CommentWriteController } from "../controllers/comment/CommentWriteController.js";

const router = Router();

router.get("/", CommentReadController.list);
router.post("/", CommentWriteController.create);
router.patch("/:id", CommentWriteController.update);
router.delete("/:id", CommentWriteController.remove);

export default router;
