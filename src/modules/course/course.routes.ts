import { Router, type Router as ExpressRouter } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { getCourses, createCourse, updateCourse, getCourseById, getCourseEnrollments, getCourseSessions, previewSessions, generateSessions, deleteAllSessions, deleteSessionsByIds } from "./course.controller.js";

const router: ExpressRouter = Router();

router.get("/", authenticate, getCourses);
router.post("/", authenticate, createCourse);
router.get("/:id", authenticate, getCourseById);
router.patch("/:id", authenticate, updateCourse);
router.get("/:id/sessions", authenticate, getCourseSessions);
router.get("/:id/enrollments", authenticate, getCourseEnrollments);
router.get("/:id/preview-sessions", authenticate, previewSessions);
router.post("/:id/generate-sessions", authenticate, generateSessions);
router.delete("/:id/sessions/bulk",    authenticate, deleteSessionsByIds);
router.delete("/:id/sessions",         authenticate, deleteAllSessions);

export default router;
