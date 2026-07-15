import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const hrs = await prisma.user.findMany({ where: { role: "HR_ADMIN" } });
  let created = 0;

  for (const hr of hrs) {
    const employeeId = hr.employeeId || hr.username;
    if (!employeeId) continue;
    const existing = await prisma.employeeRecord.findUnique({ where: { employeeId } });
    if (!existing) {
      await prisma.employeeRecord.create({
        data: {
          employeeId,
          name: hr.name || hr.username,
          email: hr.email ?? `${employeeId}@local`,
          position: hr.position || "HR Administrator",
          departmentName: hr.departmentName || "Human Resources",
          isActive: hr.isActive ?? true,
        },
      });
      created++;
    }
  }

  console.log(`Sync complete. Created ${created} employeeRecord(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
