import type { Response } from "express";
import type { AuthRequest } from "../../middleware/auth.middleware.js";
import courseService from "./course.service.js";

/** GET /api/courses/:id — admin auth required */
export const getCourseById = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  try {
    const course = await courseService.getCourseById(req.admin!.id, id);
    res.json({ success: true, course });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/courses/:id/sessions — admin auth required */
export const getCourseSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  try {
    const sessions = await courseService.getCourseSessions(req.admin!.id, id);
    res.json({ success: true, total: sessions.length, sessions });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/courses/:id/enrollments — admin auth required */
export const getCourseEnrollments = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  try {
    const enrollments = await courseService.getCourseEnrollments(req.admin!.id, id);
    res.json({ success: true, total: enrollments.length, enrollments });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/courses — admin auth required */
export const getCourses = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const courses = await courseService.getCourses(req.admin!.id);
    res.json({ success: true, courses });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** POST /api/courses — admin auth required */
export const createCourse = async (req: AuthRequest, res: Response): Promise<void> => {
  const { title, description, price, capacity, sessionCount, sessionTitles, startDate, scheduleRules } =
    req.body ?? {};

  if (!title || price === undefined || capacity === undefined ||
      sessionCount === undefined || !sessionTitles || !startDate || !scheduleRules) {
    res.status(400).json({
      success: false,
      error: '"title", "price", "capacity", "sessionCount", "sessionTitles", "startDate", and "scheduleRules" are required.',
    });
    return;
  }

  try {
    const course = await courseService.createCourse(req.admin!.id, {
      title,
      description,
      price,
      capacity,
      sessionCount,
      sessionTitles,
      startDate,
      scheduleRules,
    });
    res.status(201).json({ success: true, course });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/courses/:id/preview-sessions — admin auth required */
export const previewSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  try {
    const result = await courseService.previewSessions(req.admin!.id, id);
    res.json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** DELETE /api/courses/:id/sessions/bulk — delete specific sessions by IDs in body */
export const deleteSessionsByIds = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  const sessionIds = req.body?.sessionIds;
  if (!Array.isArray(sessionIds) || sessionIds.length === 0) {
    res.status(400).json({ success: false, error: '"sessionIds" must be a non-empty array.' });
    return;
  }
  try {
    const result = await courseService.deleteSessionsByIds(req.admin!.id, id, sessionIds as string[]);
    res.json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** DELETE /api/courses/:id/sessions — admin auth required */
export const deleteAllSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  try {
    const result = await courseService.deleteAllSessions(req.admin!.id, id);
    res.json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** POST /api/courses/:id/generate-sessions — admin auth required */
export const generateSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  try {
    const result = await courseService.generateSessions(req.admin!.id, id);
    res.status(201).json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};
export const updateCourse = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  const { title, description, price, capacity, sessionCount, sessionTitles, startDate, scheduleRules } =
    req.body ?? {};

  const dto = {
    ...(title        !== undefined && { title }),
    ...(description  !== undefined && { description }),
    ...(price        !== undefined && { price }),
    ...(capacity     !== undefined && { capacity }),
    ...(sessionCount !== undefined && { sessionCount }),
    ...(sessionTitles !== undefined && { sessionTitles }),
    ...(startDate    !== undefined && { startDate }),
    ...(scheduleRules !== undefined && { scheduleRules }),
  };

  if (Object.keys(dto).length === 0) {
    res.status(400).json({ success: false, error: "No fields provided for update." });
    return;
  }

  try {
    const course = await courseService.updateCourse(req.admin!.id, id, dto);
    res.json({ success: true, course });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};
