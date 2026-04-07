import type { Request, Response } from "express";
import userService from "./user.service.js";
import type { UserAuthRequest } from "../../middleware/auth.middleware.js";

/** GET /api/users/courses/:courseId */
export const getCourseById = async (req: Request, res: Response): Promise<void> => {
  const courseId = req.params["courseId"] as string;
  try {
    const course = await userService.getCourseById(courseId);
    res.json({ success: true, course });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** POST /api/users/register */
export const register = async (req: Request, res: Response): Promise<void> => {
  const { email, name, password } = req.body ?? {};
  try {
    const result = await userService.register({ email, name, password });
    res.status(201).json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** POST /api/users/login */
export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body ?? {};
  try {
    const result = await userService.login({ email, password });
    res.json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/users/courses */
export const browseCourses = async (_req: Request, res: Response): Promise<void> => {
  try {
    const courses = await userService.browseCourses();
    res.json({ success: true, courses });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** POST /api/users/courses/:courseId/enroll — email required in body */
export const enroll = async (req: Request, res: Response): Promise<void> => {
  const courseId = req.params["courseId"] as string;
  const email = req.body?.email as string | undefined;

  if (!email?.trim()) {
    res.status(400).json({ success: false, error: '"email" is required.' });
    return;
  }

  try {
    const enrollment = await userService.enroll(courseId, email.trim().toLowerCase());
    res.status(201).json({ success: true, enrollment });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/users/enrollments */
export const getEnrollments = async (req: UserAuthRequest, res: Response): Promise<void> => {
  const userId = req.user!.id;
  try {
    const enrollments = await userService.getEnrollments(userId);
    res.json({ success: true, enrollments });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/users/enrollments/:courseId/sessions */
export const getEnrollmentSessions = async (req: UserAuthRequest, res: Response): Promise<void> => {
  const userId = req.user!.id;
  const courseId = req.params["courseId"] as string;
  try {
    const sessions = await userService.getEnrollmentSessions(userId, courseId);
    res.json({ success: true, sessions });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};
