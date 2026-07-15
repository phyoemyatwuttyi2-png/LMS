import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("\n=== DEPARTMENTS ===");
  const depts = await prisma.department.findMany({
    include: {
      head: { select: { id: true, name: true, employeeId: true, role: true } },
      staff: { select: { id: true, name: true, employeeId: true, role: true } },
    },
  });
  for (const d of depts) {
    console.log(`\n📂 ${d.name} (${d.code})`);
    console.log(`   Head: ${d.head ? `${d.head.name} (${d.head.employeeId})` : "❌ NONE"}`);
    console.log(`   Staff: ${d.staff.length === 0 ? "❌ NONE" : ""}`);
    for (const s of d.staff) {
      console.log(`     - ${s.name} (${s.employeeId}) [${s.role}]`);
    }
  }

  console.log("\n\n=== USERS WITHOUT DEPARTMENT ===");
  const orphans = await prisma.user.findMany({
    where: { departmentId: null },
    select: { id: true, name: true, employeeId: true, role: true, departmentName: true },
  });
  for (const u of orphans) {
    console.log(`  ⚠️  ${u.name} (${u.employeeId}) [${u.role}] departmentName="${u.departmentName ?? "null"}"`);
  }

  console.log("\n\n=== MANAGERS WITHOUT headedDepartment ===");
  const managers = await prisma.user.findMany({
    where: { role: "MANAGER" },
    include: { headedDepartment: true, department: true },
  });
  for (const m of managers) {
    console.log(`  ${m.name} (${m.employeeId})`);
    console.log(`    departmentId: ${m.departmentId ?? "null"}`);
    console.log(`    headedDepartment: ${m.headedDepartment ? `${m.headedDepartment.name}` : "❌ NOT SET"}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
