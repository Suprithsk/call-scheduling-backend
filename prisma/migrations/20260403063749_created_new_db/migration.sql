-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "originalEndTime" TIMESTAMP(3),
ADD COLUMN     "originalStartTime" TIMESTAMP(3),
ADD COLUMN     "rescheduledAt" TIMESTAMP(3);
