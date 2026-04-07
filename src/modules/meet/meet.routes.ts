import { Router, type Router as ExpressRouter } from "express";
import { createMeeting } from "./meet.controller.js";

const router: ExpressRouter = Router();

// POST /api/meet/create
// router.post("/create", createMeeting);

export default router;
