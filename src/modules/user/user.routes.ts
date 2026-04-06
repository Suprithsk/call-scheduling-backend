import { Router, type Router as ExpressRouter } from "express";
import { register, login, enroll, getEnrollments, getEnrollmentSessions, browseCourses, getCourseById } from "./user.controller.js";
import { authenticateUser } from "../../middleware/auth.middleware.js";

const router: ExpressRouter = Router();

router.post("/register", register);
router.post("/login",    login);

router.get("/courses",                                browseCourses);
router.get("/courses/:courseId",                      getCourseById);
router.post("/courses/:courseId/enroll",              authenticateUser, enroll);
router.get("/enrollments",                            authenticateUser, getEnrollments);
router.get("/enrollments/:courseId/sessions",         authenticateUser, getEnrollmentSessions);

export default router;
