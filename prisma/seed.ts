import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { syncLeaveBalancesForUser } from "../src/lib/leaveEntitlements";
import { getMyanmarPublicHolidayYears } from "../src/lib/myanmarHolidays";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await hash("Admin@123", 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: "superadmin@skylark.com" },
    update: { phone: "+94771234567" },
    create: {
      employeeId: "SA-0001",
      username: "SA-0001",
      email: "superadmin@skylark.com",
      phone: "+94771234567",
      name: "Super Administrator",
      address: "Headquarters",
      position: "Super Admin",
      departmentName: "Executive",
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });

  const departments = [
    { name: "Project Department", code: "PROJ", description: "Project delivery and planning" },
    { name: "Business Department", code: "BIZ", description: "Business operations and strategy" },
  ];

  const createdDepts = [];
  for (const d of departments) {
    const dept = await prisma.department.upsert({
      where: { code: d.code },
      update: { name: d.name, description: d.description },
      create: d,
    });
    createdDepts.push(dept);
  }

  // Remove any existing data tied to departments we are removing from the seed
  const removedDeptNames = ["Sales & Marketing Department", "Software Department"];
  const usersToRemove = await prisma.user.findMany({ where: { departmentName: { in: removedDeptNames } } });
  const userIdsToRemove = usersToRemove.map((u) => u.id);
  const employeeIdsToRemove = usersToRemove.map((u) => u.employeeId).filter(Boolean);
  if (userIdsToRemove.length) {
    await prisma.leaveRequest.deleteMany({ where: { userId: { in: userIdsToRemove } } });
    await prisma.user.deleteMany({ where: { id: { in: userIdsToRemove } } });
  }
  if (employeeIdsToRemove.length) {
    await prisma.employeeRecord.deleteMany({ where: { employeeId: { in: employeeIdsToRemove } } });
  }
  // Remove any leftover department entries by code
  await prisma.department.deleteMany({ where: { code: { in: ["SALES", "SW"] } } });

  const createEmployeeRecord = async (record: {
    employeeId: string;
    name: string;
    email: string;
    phone?: string;
    address?: string;
    position?: string;
    departmentName?: string;
    role?: string;
    isActive?: boolean;
    employmentType?: string;
    joinDate?: Date;
  }) =>
    prisma.employeeRecord.upsert({
      where: { employeeId: record.employeeId },
      update: {
        name: record.name,
        email: record.email,
        phone: record.phone,
        address: record.address,
        position: record.position,
        departmentName: record.departmentName,
        role: record.role ?? "EMPLOYEE",
        isActive: record.isActive ?? true,
        employmentType: record.employmentType,
        joinDate: record.joinDate,
      },
      create: {
        employeeId: record.employeeId,
        name: record.name,
        email: record.email,
        phone: record.phone,
        address: record.address,
        position: record.position,
        departmentName: record.departmentName,
        role: record.role ?? "EMPLOYEE",
        isActive: record.isActive ?? true,
        employmentType: record.employmentType,
        joinDate: record.joinDate,
      },
    });

  await createEmployeeRecord({
    employeeId: "SA-0001",
    name: "Super Administrator",
    email: "superadmin@skylark.com",
    phone: "+94771234567",
    address: "Headquarters",
    position: "Super Admin",
    departmentName: "Executive",
    role: "SUPER_ADMIN",
    isActive: true,
  });

  await createEmployeeRecord({
    employeeId: "HR-0001",
    name: "HR Administrator",
    email: "hr@skylark.com",
    phone: "+94771234568",
    address: "Human Resources Office",
    position: "HR Administrator",
    departmentName: createdDepts[0].name,
    role: "HR_ADMIN",
    isActive: true,
  });
  await createEmployeeRecord({
    employeeId: "HR-0002",
    name: "HR Head",
    email: "hrhod@skylark.com",
    phone: "+94771234569",
    address: "Human Resources Office",
    position: "HR Head",
    departmentName: createdDepts[0].name,
    role: "HR_HOD",
    isActive: true,
  });
  // Manager for removed departments is not seeded.

  const hrPassword = await hash("HrAdmin@123", 12);
  const hrAdmin = await prisma.user.upsert({
    where: { email: "hr@skylark.com" },
    update: {},
    create: {
      employeeId: "HR-0001",
      username: "HR-0001",
      email: "hr@skylark.com",
      name: "HR Administrator",
      address: "Human Resources Office",
      position: "HR Administrator",
      departmentName: createdDepts[0].name,
      passwordHash: hrPassword,
      role: "HR_ADMIN",
      departmentId: createdDepts[0].id,
      hrPermissions: {
        create: {
          canApproveLeave: true,
          canManageEmployees: true,
          canViewReports: true,
          canManagePolicies: false,
          canManageDepartments: false,
        },
      },
    },
  });

  // Seed an HR HOD user
  const hrHodPassword = await hash("HrHod@123", 12);
  const existingHod = await prisma.user.findUnique({ where: { email: "hrhod@skylark.com" } });
  if (!existingHod) {
    await prisma.user.create({
      data: {
        employeeId: "HR-0002",
        username: "HR-0002",
        email: "hrhod@skylark.com",
        name: "HR Head",
        address: "Human Resources Office",
        position: "HR Head",
        departmentName: createdDepts[0].name,
        passwordHash: hrHodPassword,
        role: "HR_HOD",
        departmentId: createdDepts[0].id,
      },
    });
  }

  // Additional seeded HR user for local testing
  const hr4Password = await hash("HrAdmin@123", 12);
  await createEmployeeRecord({
    employeeId: "HR-0004",
    name: "HR Tester",
    email: "hr4@skylark.com",
    phone: "+94771234599",
    address: "HR Office",
    position: "HR Assistant",
    departmentName: createdDepts[0].name,
    role: "HR_ADMIN",
    isActive: true,
  });

  // Safely create or update HR-0004 without violating unique constraints
  const existingByUsername = await prisma.user.findUnique({ where: { username: "HR-0004" } });
  const existingByEmail = await prisma.user.findUnique({ where: { email: "hr4@skylark.com" } });

  if (!existingByUsername && !existingByEmail) {
    await prisma.user.create({
      data: {
        employeeId: "HR-0004",
        username: "HR-0004",
        email: "hr4@skylark.com",
        name: "HR Tester",
        address: "HR Office",
        position: "HR Assistant",
        departmentName: createdDepts[0].name,
        passwordHash: hr4Password,
        role: "HR_ADMIN",
        departmentId: createdDepts[0].id,
      },
    });
  } else if (!existingByUsername && existingByEmail) {
    await prisma.user.update({ where: { email: "hr4@skylark.com" }, data: { username: "HR-0004", passwordHash: hr4Password } });
  } else if (existingByUsername) {
    await prisma.user.update({ where: { username: "HR-0004" }, data: { passwordHash: hr4Password } });
  }

  // Manager account for removed departments is omitted.

  const permanentJoinDate = new Date("2020-01-15");
  const empPassword = await hash("Employee@123", 12);
  const employees = [
    { employeeId: "EMP-1003", username: "alex.lee", email: "alex@skylark.com", name: "Alex Lee", dept: 1, position: "Project Coordinator", phone: "+94771234572", employmentType: "Contract" },
    { employeeId: "EMP-1004", username: "sam.taylor", email: "sam@skylark.com", name: "Sam Taylor", dept: 0, position: "Business Analyst", phone: "+94771234573", employmentType: "Intern" },
  ];

  const createdEmployees = [];
  for (const e of employees) {
    await createEmployeeRecord({
      employeeId: e.employeeId,
      name: e.name,
      email: e.email,
      phone: e.phone,
      address: `${createdDepts[e.dept].name} Office`,
      position: e.position,
      departmentName: createdDepts[e.dept].name,
      role: "EMPLOYEE",
      isActive: true,
      joinDate: permanentJoinDate,
      employmentType: e.employmentType,
    });

    const user = await prisma.user.upsert({
      where: { email: e.email },
      update: {
        employmentType: e.employmentType,
        joinDate: permanentJoinDate,
      },
      create: {
        employeeId: e.employeeId,
        username: e.username,
        email: e.email,
        name: e.name,
        address: `${createdDepts[e.dept].name} Office`,
        position: e.position,
        departmentName: createdDepts[e.dept].name,
        employmentType: e.employmentType,
        joinDate: permanentJoinDate,
        passwordHash: empPassword,
        role: "EMPLOYEE",
        departmentId: createdDepts[e.dept].id,
      },
    });
    createdEmployees.push(user);

    await prisma.$transaction(async (tx) => {
      await syncLeaveBalancesForUser(tx, user.id, {
        joinDate: permanentJoinDate,
        employmentType: e.employmentType,
      });
    });
  }

  // Department head assignment for removed departments skipped.

  const existingPolicy = await prisma.leavePolicy.findFirst({
    where: { name: "Standard Company Leave Policy" },
  });

  if (!existingPolicy) {
    await prisma.leavePolicy.create({
      data: {
        name: "Standard Company Leave Policy",
        description: "Default leave policy for all employees",
        annualLeaveLimit: 14,
        approvalWorkflow: "HR_THEN_MANAGER",
        carryForwardEnabled: true,
        maxCarryForwardDays: 5,
        leaveTypes: {
          create: [
            { code: "ANNUAL", displayName: "Annual Leave", maxDaysPerYear: 14 },
            { code: "CASUAL", displayName: "Casual Leave", maxDaysPerYear: 7 },
            { code: "MEDICAL", displayName: "Medical Leave", maxDaysPerYear: 10, requiresDocument: true },
            { code: "UNPAID_MEDICAL", displayName: "Extended Medical Leave (Unpaid)", maxDaysPerYear: 30, requiresDocument: true },
            { code: "MARRIAGE", displayName: "Marriage Leave", maxDaysPerYear: 3 },
            { code: "EXAMINATION", displayName: "Examination Leave", maxDaysPerYear: 5 },
            { code: "MATERNITY", displayName: "Maternity Leave", maxDaysPerYear: 56, requiresDocument: true },
            { code: "SOCIAL_BEREAVEMENT", displayName: "Social & Bereavement Leave", maxDaysPerYear: 3 },
          ],
        },
      },
    });
  }

  const now = new Date();
  const count = await prisma.leaveRequest.count();
  if (count === 0 && createdEmployees.length > 0) {
    for (const user of createdEmployees) {
      const days = 1;
      const start = new Date(now);
      start.setDate(start.getDate() + Math.floor(Math.random() * 14) + 1);
      const end = new Date(start);
      end.setDate(end.getDate() + days - 1);

      await prisma.leaveRequest.create({
        data: {
          userId: user.id,
          leaveType: "CASUAL",
          startDate: start,
          endDate: end,
          totalDays: days,
          status: "PENDING",
          reason: "Sample leave request for demo",
        },
      });
    }
  }

  const myanmarHolidays = getMyanmarPublicHolidayYears(2024, 5);
  for (const holiday of myanmarHolidays) {
    await prisma.companyHoliday.upsert({
      where: { date: new Date(holiday.date) },
      update: {
        name: holiday.name,
        description: holiday.description,
      },
      create: {
        name: holiday.name,
        date: new Date(holiday.date),
        description: holiday.description,
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: superAdmin.id,
      action: "SEED",
      entityType: "System",
      details: "Database seeded with demo data",
    },
  });

  console.log("Seed completed.");
  console.log("Super Admin: superadmin | superadmin@skylark.com | +94771234567 — Password: Admin@123");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
