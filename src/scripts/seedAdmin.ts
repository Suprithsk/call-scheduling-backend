import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_NAME = process.env.ADMIN_NAME ?? "Admin";

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("Error: ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env");
  process.exit(1);
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string,
});
const prisma = new PrismaClient({ adapter });

async function seedAdmin() {
  try {
    const existing = await prisma.admin.findUnique({
      where: { email: ADMIN_EMAIL as string },
    });

    if (existing) {
      console.log("Admin already exists — skipping seed.");
      return;
    }

    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD as string, 10);

    await prisma.admin.create({
      data: {
        name: ADMIN_NAME,
        email: ADMIN_EMAIL as string,
        password: hashedPassword,
      },
    });

    console.log("Admin created successfully.");
    console.log(`  Name:  ${ADMIN_NAME}`);
    console.log(`  Email: ${ADMIN_EMAIL}`);
  } catch (error) {
    console.error("Seed failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedAdmin();
