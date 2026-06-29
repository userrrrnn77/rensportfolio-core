import { Router } from "express";
import { PresignController } from "../controllers/upload/PresignController.js";

const router = Router();

router.post("/presign", PresignController.create);

export default router;
