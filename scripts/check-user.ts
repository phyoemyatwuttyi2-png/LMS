import { PrismaClient } from "@prisma/client";
import { compare } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const id = "HR-0005";
  const password = "yoon@123";

  console.log(`\n--- Checking User: ${id} ---\n`);

  // Check User table
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { employeeId: id.toUpperCase() },
        { username: id },
        { email: id.toLowerCase() },
      ],
    },
  });

  if (user) {
    console.log("✅ User FOUND in User table:");
    console.log(`   ID: ${user.id}`);
    console.log(`   employeeId: ${user.employeeId}`);
    console.log(`   username: ${user.username}`);
    console.log(`   email: ${user.email}`);
    console.log(`   name: ${user.name}`);
    console.log(`   role: ${user.role}`);
    console.log(`   isActive: ${user.isActive}`);

    // Check password
    const valid = await compare(password, user.passwordHash);
    console.log(`   Password "${password}" valid: ${valid}`);
    console.log(`   passwordHash: ${user.passwordHash}`);
  } else {
    console.log("❌ User NOT FOUND in User table");
  }

  // Check EmployeeRecord table
  const empRecord = await prisma.employeeRecord.findFirst({
    where: {
      OR: [
        { employeeId: id.toUpperCase() },
        { email: id.toLowerCase() },
      ],
    },
  });

  if (empRecord) {
    console.log("\n✅ EmployeeRecord FOUND:");
    console.log(`   employeeId: ${empRecord.employeeId}`);
    console.log(`   name: ${empRecord.name}`);
    console.log(`   isActive: ${empRecord.isActive}`);
  } else {
    console.log("\n❌ EmployeeRecord NOT FOUND — this will block login!");
  }

  // List all users for reference
  console.log("\n--- All Users in DB ---");
  const allUsers = await prisma.user.findMany({
    select: { employeeId: true, username: true, email: true, role: true, isActive: true },
  });
  for (const u of allUsers) {
    console.log(`   ${u.employeeId} | ${u.username} | ${u.email} | ${u.role} | active=${u.isActive}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
