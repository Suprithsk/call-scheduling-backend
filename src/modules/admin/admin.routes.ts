import { Router, type Router as ExpressRouter } from "express";
import {
  loginAdmin,
  createAdmin,
  getAdmins,
  getAdminById,
  updateAdmin,
  deleteAdmin,
} from "./admin.controller.js";

const router: ExpressRouter = Router();

router.post("/login", loginAdmin);
router.post("/", createAdmin);
router.get("/", getAdmins);
router.get("/:id", getAdminById);
router.patch("/:id", updateAdmin);
router.delete("/:id", deleteAdmin);

export default router;
