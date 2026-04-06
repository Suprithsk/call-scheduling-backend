import "dotenv/config";
import app from "./app.js";
import logger from "./utils/logger.js";
import prisma from "./config/prisma.js";

const PORT = process.env.PORT ?? 3000;

async function bootstrap(): Promise<void> {
  try {
    // Verify DB connection
    await prisma.$connect();
    logger.info("Connected to PostgreSQL via Prisma");

    app.listen(PORT, () => {
      logger.info(`Server listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error("Failed to start server", { error });
    process.exit(1);
  }
}

// Graceful shutdown
const shutdown = async (): Promise<void> => {
  logger.info("Shutting down gracefully…");
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

bootstrap();
