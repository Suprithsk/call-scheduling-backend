import type { Request, Response, NextFunction } from "express";
import { createMeetLink } from "./google-meet.service.js";

const CUSTOMER_EMAIL = "suprithsk2001@gmail.com";
const CUSTOMER_NAME  = "Suprith SK";

/**
 * POST /api/meet/create
 * Body (all optional — defaults are hardcoded for now):
 *   { startTime?: ISO string, endTime?: ISO string, title?: string }
 */
export const createMeeting = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const body = (req.body ?? {}) as { startTime?: string; endTime?: string; title?: string };

    const startTime = body.startTime ? new Date(body.startTime) : new Date();
    const endTime   = body.endTime   ? new Date(body.endTime)   : new Date(startTime.getTime() + 30 * 60 * 1000);

    const meetLink = await createMeetLink({
      customerEmail: CUSTOMER_EMAIL,
      customerName:  CUSTOMER_NAME,
      startTime,
      endTime,
      title: body.title,
    });

    res.status(201).json({
      success: true,
      meetLink,
      startTime: startTime.toISOString(),
      endTime:   endTime.toISOString(),
    });
  } catch (err) {
    next(err);
  }
};
