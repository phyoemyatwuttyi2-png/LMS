import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Get all departments
  const hrDept = await prisma.department.findUnique({ where: { code: "HR" } });
  const projDept = await prisma.department.findUnique({ where: { code: "PROJ" } });
  const salesDept = await prisma.department.findUnique({ where: { code: "SALES" } });

  if (!hrDept || !projDept || !salesDept) {
    console.error("Missing departments!");
    return;
  }

  // === 1. Move HR Admins to Office Administration (HR) department ===
  const hrAdmins = await prisma.user.findMany({
    where: { role: "HR_ADMIN" },
    select: { id: true, name: true, employeeId: true, departmentId: true },
  });

  for (const hr of hrAdmins) {
    await prisma.user.update({
      where: { id: hr.id },
      data: {
        departmentId: hrDept.id,
        departmentName: hrDept.name,
      },
    });
    // Keep EmployeeRecord in sync
    await prisma.employeeRecord.updateMany({
      where: { employeeId: hr.employeeId },
      data: { departmentName: hrDept.name },
    });
    console.log(`✅ Moved ${hr.name} (${hr.employeeId}) → ${hrDept.name}`);
  }

  // === 2. Set HR-0001 as head of Office Administration (HR) ===
  const hr0001 = await prisma.user.findUnique({ where: { employeeId: "HR-0001" } });
  if (hr0001) {
    await prisma.department.update({
      where: { id: hrDept.id },
      data: { headId: hr0001.id },
    });
    console.log(`✅ Set ${hr0001.name} (HR-0001) as head of ${hrDept.name}`);
  }

  // === 3. For Project Mgmt dept — Sam Taylor is the only non-HR member left ===
  //    The dept now has no manager. If there's no head, leave requests
  //    route to HR admins (which is correct behavior).
  //    But let's check if we can promote or assign someone.

  // Sam Taylor (EMP-1004) is an EMPLOYEE — keep as-is in Project Mgmt.
  // Project Mgmt will use the HR fallback for leave approvals, which is fine.

  // === 4. Sales & Marketing — Jane Smith is alone ===
  // Same: no manager available, HR fallback will handle leave requests.

  // === FINAL STATE ===
  console.log("\n\n========================================");
  console.log("   FINAL DEPARTMENT STRUCTURE");
  console.log("========================================\n");

  const depts = await prisma.department.findMany({
    include: {
      head: { select: { name: true, employeeId: true, role: true } },
      staff: {
        select: { name: true, employeeId: true, role: true },
        orderBy: { role: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  for (const d of depts) {
    const headLabel = d.head
      ? `${d.head.name} (${d.head.employeeId}) [${d.head.role}]`
      : "None → Leave requests routed to HR Admins";
    console.log(`\n📂 ${d.name} (${d.code})`);
    console.log(`   🔑 Head: ${headLabel}`);
    if (d.staff.length === 0) {
      console.log(`   👤 Staff: (none)`);
    } else {
      for (const s of d.staff) {
        const isHead = d.head?.employeeId === s.employeeId ? " ← HEAD" : "";
        console.log(`   👤 ${s.name} (${s.employeeId}) [${s.role}]${isHead}`);
      }
    }
  }

  // Show orphaned users
  const orphans = await prisma.user.findMany({
    where: { departmentId: null },
    select: { name: true, employeeId: true, role: true },
  });
  if (orphans.length > 0) {
    console.log("\n⚠️  USERS WITHOUT DEPARTMENT:");
    for (const u of orphans) {
      console.log(`   ${u.name} (${u.employeeId}) [${u.role}]`);
    }
  } else {
    console.log("\n✅ All users are assigned to departments!");
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
