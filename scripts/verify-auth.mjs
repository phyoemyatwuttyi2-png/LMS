import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

try {
  const user = await prisma.user.findUnique({ where: { employeeId: 'SA-0001' } });
  console.log('USER', JSON.stringify(user, null, 2));
  if (user) {
    console.log('COMPARE_ADMIN123', await bcrypt.compare('Admin@123', user.passwordHash));
  }
} finally {
  await prisma.$disconnect();
}
