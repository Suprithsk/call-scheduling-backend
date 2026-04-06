import type { Response } from "express";
import type { AuthRequest } from "../../middleware/auth.middleware.js";
import availabilityService from "./availability.service.js";

/** POST /api/availability — bulk create, skip duplicates */
export const setAvailability = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const { slots } = req.body ?? {};

  if (!Array.isArray(slots) || slots.length === 0) {
    res.status(400).json({ success: false, error: '"slots" must be a non-empty array.' });
    return;
  }

  try {
    const result = await availabilityService.bulkCreate(req.admin!.id, slots);
    res.status(201).json({ success: true, ...result });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/** GET /api/availability — all configured slots for the authenticated admin */
export const getAvailability = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const slots = await availabilityService.getByAdmin(req.admin!.id);
  res.json({ success: true, slots });
};

/**
 * GET /api/availability/slots?adminEmail=xxx&date=YYYY-MM-DD
 * Public — no auth required. Returns open slots for a given date.
 */
export const getAvailableSlots = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const { adminEmail, date } = req.query as { adminEmail?: string; date?: string };

  if (!adminEmail || !date) {
    res.status(400).json({ success: false, error: '"adminEmail" and "date" query params are required.' });
    return;
  }

  try {
    const slots = await availabilityService.getSlotsForDate(adminEmail, date);
    res.json({ success: true, date, slots });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/**
 * POST /api/availability/block
 * Body: { availabilityId, date, reason? }
 * Admin auth required.
 */
export const blockSlot = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const { availabilityId, date, reason } = req.body ?? {};

  if (!availabilityId || !date) {
    res.status(400).json({ success: false, error: '"availabilityId" and "date" are required.' });
    return;
  }

  try {
    const block = await availabilityService.blockSlot(req.admin!.id, { availabilityId, date, reason });
    res.status(201).json({ success: true, block });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};

/**
 * DELETE /api/availability/block/:availabilityId/:date
 * Admin auth required.
 */
export const unblockSlot = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const { availabilityId, date } = req.params as { availabilityId: string; date: string };

  try {
    await availabilityService.unblockSlot(req.admin!.id, availabilityId, date);
    res.json({ success: true, message: "Block removed." });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status ?? 500).json({ success: false, error: e.message ?? "Internal server error" });
  }
};
