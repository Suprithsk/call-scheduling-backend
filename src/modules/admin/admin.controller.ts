import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "../../config/prisma.js";
import { generateToken } from "../../middleware/auth.middleware.js";

/**
 * Admin Controller
 */

/** POST /api/admins/login */
export const loginAdmin = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body ?? {};

  if (!email || !password) {
    res.status(400).json({ success: false, error: '"email" and "password" are required.' });
    return;
  }

  try {
    const admin = await prisma.admin.findUnique({ where: { email } });
    if (!admin || !admin.password) {
      res.status(401).json({ success: false, error: "Invalid credentials." });
      return;
    }

    const valid = await bcrypt.compare(password, admin.password);
    if (!valid) {
      res.status(401).json({ success: false, error: "Invalid credentials." });
      return;
    }

    const token = generateToken(admin.id);
    const { password: _pw, ...adminData } = admin;
    res.json({ success: true, token, admin: adminData });
  } catch {
    res.status(500).json({ success: false, error: "Internal server error." });
  }
};
export const createAdmin = (_req: Request, res: Response): void => {
  res.status(501).json({ success: false, message: "Not Implemented" });
};

export const getAdmins = (_req: Request, res: Response): void => {
  res.status(501).json({ success: false, message: "Not Implemented" });
};

export const getAdminById = (_req: Request, res: Response): void => {
  res.status(501).json({ success: false, message: "Not Implemented" });
};

export const updateAdmin = (_req: Request, res: Response): void => {
  res.status(501).json({ success: false, message: "Not Implemented" });
};

export const deleteAdmin = (_req: Request, res: Response): void => {
  res.status(501).json({ success: false, message: "Not Implemented" });
};
