import { Router, type Router as ExpressRouter } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import {
  setAvailability,
  getAvailability,
  getAvailableSlots,
  blockSlot,
  unblockSlot,
} from "./availability.controller.js";

const router: ExpressRouter = Router();

// ── Public (no auth) ─────────────────────────────────────
// GET /api/availability/slots?adminId=xxx&date=YYYY-MM-DD
router.get("/slots", getAvailableSlots);

// ── Admin auth required ──────────────────────────────────
router.post("/", authenticate, setAvailability);   // bulk create, skips duplicates
router.get("/", authenticate, getAvailability);    // all configured slots

// Block / unblock a recurring slot for a specific date
// POST   /api/availability/block   body: { availabilityId, date, reason? }
// DELETE /api/availability/block/:availabilityId/:date
router.post("/block", authenticate, blockSlot);
router.delete("/block/:availabilityId/:date", authenticate, unblockSlot);

export default router;
