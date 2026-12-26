/*
  Warnings:

  - A unique constraint covering the columns `[subscriptionId,renewalDate,daysBefore]` on the table `Reminder` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Reminder_subscriptionId_renewalDate_key";

-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN     "daysBefore" INTEGER NOT NULL DEFAULT 3;

-- CreateIndex
CREATE UNIQUE INDEX "Reminder_subscriptionId_renewalDate_daysBefore_key" ON "Reminder"("subscriptionId", "renewalDate", "daysBefore");
