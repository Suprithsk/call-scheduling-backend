import express, { type Application } from "express";
import { adminRouter }        from "./modules/admin/index.js";
import { availabilityRouter } from "./modules/availability/index.js";
import { bookingRouter }      from "./modules/booking/index.js";
import { meetRouter }         from "./modules/meet/index.js";
import { courseRouter }       from "./modules/course/index.js";
import { userRouter }         from "./modules/user/index.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";

const app: Application = express();

//! ─── Global Middleware ───────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

//! ─── Health Check ────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is running",
    timestamp: new Date().toISOString(),
  });
});

// ─── API Routes ──────────────────────────────────────────
app.use("/api/admins",       adminRouter);
app.use("/api/availability", availabilityRouter);
app.use("/api/bookings",     bookingRouter);
app.use("/api/meet",         meetRouter);
app.use("/api/courses",      courseRouter);
app.use("/api/users",        userRouter);

// ─── Error Handling ──────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
