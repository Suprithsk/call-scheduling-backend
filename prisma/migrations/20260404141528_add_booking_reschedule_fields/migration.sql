-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "originalAvailabilityId" TEXT,
ADD COLUMN     "originalDate" DATE,
ADD COLUMN     "rescheduledAt" TIMESTAMP(3);
