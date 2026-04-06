import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";
import type { Admin } from "@prisma/client";

export type AdminPayload = Omit<Admin, "password">;

export interface AuthRequest extends Request {
  admin?: AdminPayload;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "No token provided" });
    return;
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as {
      adminId: string;
    };

    const admin = await prisma.admin.findUnique({
      where: { id: decoded.adminId },
      omit: { password: true },
    });

    if (!admin) {
      res.status(401).json({ error: "Admin not found" });
      return;
    }

    req.admin = admin;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

export const generateToken = (adminId: string): string => {
  return jwt.sign({ adminId }, process.env.JWT_SECRET as string, {
    expiresIn: "7d",
  });
};
