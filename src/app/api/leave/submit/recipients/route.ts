export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { getLeaveSubmitEmailRecipients, getLeaveSubmitEmailDestinationLabel } from "@/lib/leaveEmailHelpers";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, departmentId: true, departmentName: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const recipients = await getLeaveSubmitEmailRecipients({
    userId: user.id,
    role: user.role,
    departmentId: user.departmentId ?? null,
    departmentName: user.departmentName ?? null,
  });

  return NextResponse.json({
    recipients: recipients.map((recipient) => ({
      id: recipient.id,
      email: recipient.email,
      name: recipient.name,
      role: recipient.role,
    })),
    label: getLeaveSubmitEmailDestinationLabel(user.role),
    submitterName: user.name || user.email || "Staff",
    role: user.role,
  });
}
