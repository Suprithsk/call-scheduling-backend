/*
  Warnings:

  - You are about to drop the column `endTime` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the column `startTime` on the `bookings` table. All the data in the column will be lost.
  - You are about to drop the `availability_overrides` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `blocked_slots` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[adminId,dayOfWeek,startTime,endTime]` on the table `availabilities` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[availabilityId,date]` on the table `bookings` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `password` to the `admins` table without a default value. This is not possible if the table is not empty.
  - Added the required column `availabilityId` to the `bookings` table without a default value. This is not possible if the table is not empty.
  - Added the required column `date` to the `bookings` table without a default value. This is not possible if the table is not empty.
  - Made the column `meetLink` on table `bookings` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "RecurrenceType" AS ENUM ('DAILY', 'WEEKLY');

-- DropForeignKey
ALTER TABLE "availability_overrides" DROP CONSTRAINT "availability_overrides_adminId_fkey";

-- DropForeignKey
ALTER TABLE "blocked_slots" DROP CONSTRAINT "blocked_slots_adminId_fkey";

-- DropIndex
DROP INDEX "bookings_adminId_startTime_key";

-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "password" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "bookings" DROP COLUMN "endTime",
DROP COLUMN "startTime",
ADD COLUMN     "availabilityId" TEXT NOT NULL,
ADD COLUMN     "date" DATE NOT NULL,
ALTER COLUMN "meetLink" SET NOT NULL;

-- DropTable
DROP TABLE "availability_overrides";

-- DropTable
DROP TABLE "blocked_slots";

-- CreateTable
CREATE TABLE "availability_blocks" (
    "id" TEXT NOT NULL,
    "availabilityId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "reason" TEXT,
    "sessionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "availability_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "price" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_schedule_rules" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "recurrenceType" "RecurrenceType" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "interval" INTEGER NOT NULL DEFAULT 1,
    "dayOfWeek" INTEGER,
    "startTime" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,

    CONSTRAINT "course_schedule_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "meetLink" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "availability_blocks_availabilityId_date_key" ON "availability_blocks"("availabilityId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "availabilities_adminId_dayOfWeek_startTime_endTime_key" ON "availabilities"("adminId", "dayOfWeek", "startTime", "endTime");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_availabilityId_date_key" ON "bookings"("availabilityId", "date");

-- AddForeignKey
ALTER TABLE "availability_blocks" ADD CONSTRAINT "availability_blocks_availabilityId_fkey" FOREIGN KEY ("availabilityId") REFERENCES "availabilities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_blocks" ADD CONSTRAINT "availability_blocks_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_availabilityId_fkey" FOREIGN KEY ("availabilityId") REFERENCES "availabilities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_rules" ADD CONSTRAINT "course_schedule_rules_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
