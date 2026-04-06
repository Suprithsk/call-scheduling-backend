/*
  Warnings:

  - You are about to drop the column `endDate` on the `course_schedule_rules` table. All the data in the column will be lost.
  - You are about to drop the column `startDate` on the `course_schedule_rules` table. All the data in the column will be lost.
  - Added the required column `startDate` to the `courses` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "course_schedule_rules" DROP COLUMN "endDate",
DROP COLUMN "startDate";

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "startDate" DATE NOT NULL;
