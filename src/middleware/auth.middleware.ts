import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";
import type { Admin, User } from "@prisma/client";

// ─── Admin auth ───────────────────────────────────────────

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

// ─── User auth ────────────────────────────────────────────

export type UserPayload = Omit<User, "password">;

export interface UserAuthRequest extends Request {
  user?: UserPayload;
}

export const authenticateUser = async (
  req: UserAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "No token provided" });
    return;
  }

  try {
    const token   = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: string };

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      omit:  { password: true },
    });

    if (!user) {
      res.status(401).json({ error: "User not found" });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ error: "Account not activated. Please register to activate your account." });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

export const generateUserToken = (userId: string): string => {
  return jwt.sign({ userId }, process.env.JWT_SECRET as string, { expiresIn: "7d" });
};
