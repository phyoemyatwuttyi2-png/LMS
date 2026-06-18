-- AlterTable
ALTER TABLE "EmployeeRecord" ADD COLUMN "basicSalary" REAL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "basicSalary" REAL;

-- CreateTable
CREATE TABLE "AppSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SalaryRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "basicSalary" REAL NOT NULL,
    "unleaveDays" REAL NOT NULL,
    "dailySalary" REAL NOT NULL,
    "bonus" REAL NOT NULL DEFAULT 0,
    "totalSalary" REAL NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalaryRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_LeaveRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "managerId" TEXT,
    "leaveType" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "totalDays" REAL NOT NULL DEFAULT 0,
    "isHalfDay" BOOLEAN NOT NULL DEFAULT false,
    "medicalDocument" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "rejectionReason" TEXT,
    "rejectionRemarks" TEXT,
    "isUnpaid" BOOLEAN NOT NULL DEFAULT false,
    "childbirthNumber" INTEGER,
    "managerNotes" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeaveRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LeaveRequest_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_LeaveRequest" ("childbirthNumber", "createdAt", "endDate", "id", "isHalfDay", "isUnpaid", "leaveType", "managerNotes", "medicalDocument", "reason", "rejectionReason", "rejectionRemarks", "reviewedAt", "reviewedBy", "startDate", "status", "totalDays", "updatedAt", "userId") SELECT "childbirthNumber", "createdAt", "endDate", "id", "isHalfDay", "isUnpaid", "leaveType", "managerNotes", "medicalDocument", "reason", "rejectionReason", "rejectionRemarks", "reviewedAt", "reviewedBy", "startDate", "status", "totalDays", "updatedAt", "userId" FROM "LeaveRequest";
DROP TABLE "LeaveRequest";
ALTER TABLE "new_LeaveRequest" RENAME TO "LeaveRequest";
CREATE TABLE "new_ReportSubmission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "reportType" TEXT NOT NULL DEFAULT 'GENERAL',
    "filePath" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ReportSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReportSubmission_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ReportSubmission" ("createdAt", "description", "filePath", "id", "managerId", "status", "title", "updatedAt", "userId") SELECT "createdAt", "description", "filePath", "id", "managerId", "status", "title", "updatedAt", "userId" FROM "ReportSubmission";
DROP TABLE "ReportSubmission";
ALTER TABLE "new_ReportSubmission" RENAME TO "ReportSubmission";
CREATE TABLE "new_RestrictedDate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "description" TEXT,
    "teamName" TEXT,
    "managerId" TEXT,
    "priority" INTEGER DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RestrictedDate_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_RestrictedDate" ("createdAt", "date", "description", "id", "name", "updatedAt") SELECT "createdAt", "date", "description", "id", "name", "updatedAt" FROM "RestrictedDate";
DROP TABLE "RestrictedDate";
ALTER TABLE "new_RestrictedDate" RENAME TO "RestrictedDate";
CREATE UNIQUE INDEX "RestrictedDate_date_key" ON "RestrictedDate"("date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "AppSetting_key_key" ON "AppSetting"("key");
