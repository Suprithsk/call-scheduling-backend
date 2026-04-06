import { Router, type Router as ExpressRouter } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import {
  createBooking,
  getBookings,
  getBookingById,
  confirmBooking,
  rescheduleBooking,
  cancelBooking,
} from "./booking.controller.js";

const router: ExpressRouter = Router();

router.post("/", createBooking);
router.get("/", authenticate, getBookings);
router.get("/:id", getBookingById);
router.patch("/:id/confirm", confirmBooking);
router.put("/:id/reschedule", authenticate, rescheduleBooking);
router.patch("/:id/cancel", authenticate, cancelBooking);

export default router;
