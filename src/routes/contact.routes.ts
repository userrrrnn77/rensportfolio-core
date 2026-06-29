import { Router } from "express";
import { ContactController } from "../controllers/contact/ContactController.js";

const router = Router();

router.post("/", ContactController.send);

export default router;
