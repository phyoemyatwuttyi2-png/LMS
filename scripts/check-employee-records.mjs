import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const ids = ['SA-0001', 'HR-0001', 'MG-0001', 'EMP-1001', 'EMP-1002', 'EMP-1003', 'EMP-1004'];
for (const employeeId of ids) {
  const user = await prisma.user.findFirst({ where: { employeeId } });
  const record = await prisma.employeeRecord.findFirst({ where: { employeeId } });
  console.log(`\n=== ${employeeId} ===`);
  console.log('user', user ? { employeeId: user.employeeId, email: user.email, role: user.role, isActive: user.isActive } : null);
  console.log('employeeRecord', record ? { employeeId: record.employeeId, email: record.email, role: record.role, isActive: record.isActive } : null);
}
await prisma.$disconnect();
