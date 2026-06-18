-- Add childbirth tracking and unpaid maternity flags
ALTER TABLE "User" ADD COLUMN "childbirthCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EmployeeRecord" ADD COLUMN "childbirthCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "LeaveRequest" ADD COLUMN "isUnpaid" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "LeaveRequest" ADD COLUMN "childbirthNumber" INTEGER;
