import type { Request, Response, NextFunction } from "express";
import logger from "../utils/logger.js";

interface AppError extends Error {
  statusCode?: number;
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const statusCode = err.statusCode ?? 500;
  const message = err.message || "Internal Server Error";

  logger.error(message, { statusCode, stack: err.stack });

  res.status(statusCode).json({
    success: false,
    statusCode,
    message: process.env.NODE_ENV === "production" && statusCode === 500
      ? "Internal Server Error"
      : message,
  });
};

export const notFoundHandler = (
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  res.status(404).json({
    success: false,
    statusCode: 404,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
};
