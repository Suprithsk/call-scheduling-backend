import { Router, type Router as ExpressRouter } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { createCourse, updateCourse, previewSessions, generateSessions } from "./course.controller.js";

const router: ExpressRouter = Router();

router.post("/", authenticate, createCourse);
router.patch("/:id", authenticate, updateCourse);
router.get("/:id/preview-sessions", authenticate, previewSessions);
router.post("/:id/generate-sessions", authenticate, generateSessions);

export default router;
