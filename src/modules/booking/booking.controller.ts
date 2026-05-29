import type { Request, Response } from "express";
import type { AuthRequest } from "../../middleware/auth.middleware.js";
import bookingService from "./booking.service.js";

/**
 * POST /api/bookings
 * Public — no auth required.
 * Body: { availabilityId, date, name, email }
 */
export const createBooking = async (req: Request, res: Response): Promise<void> => {
  const { availabilityId, date, name, email } = req.body ?? {};

  if (!availabilityId || !date || !name || !email) {
    res.status(400).json({
      success: false,
      error: '"availabilityId", "date", "name", and "email" are required.',
    });
    return;
  }

  try {
    const booking = await bookingService.createBooking({ availabilityId, date, name, email });
    res.status(201).json({ success: true, booking });
  } catch (err: unknown) {
    console.log(err)
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

export const getBookings = async (req: AuthRequest, res: Response): Promise<void> => {
  const { filter, search, page, limit } = req.query as Record<string, string | undefined>;

  if (filter && !["upcoming", "completed", "all"].includes(filter)) {
    res.status(400).json({ success: false, error: '"filter" must be "upcoming", "completed", or "all".' });
    return;
  }

  try {
    const result = await bookingService.getBookings(req.admin!.id, {
      filter: filter as "upcoming" | "completed" | "all" | undefined,
      search,
      page:  page  ? parseInt(page,  10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
    res.json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

export const getBookingById = (_req: Request, res: Response): void => {
  res.status(501).json({ success: false, message: "Not Implemented" });
};

export const confirmBooking = (_req: Request, res: Response): void => {
  res.status(501).json({ success: false, message: "Not Implemented" });
};

export const rescheduleBooking = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  const { newAvailabilityId, newDate } = req.body ?? {};

  if (!newAvailabilityId || !newDate) {
    res.status(400).json({ success: false, error: '"newAvailabilityId" and "newDate" are required.' });
    return;
  }

  try {
    const booking = await bookingService.rescheduleBooking(req.admin!.id, id, { newAvailabilityId, newDate });
    res.json({ success: true, booking });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

export const cancelBooking = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  try {
    await bookingService.cancelBooking(req.admin!.id, id);
    res.json({ success: true, message: "Booking cancelled." });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};
