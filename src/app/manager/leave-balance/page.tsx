import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import { LeaveBalanceSummaryTable } from "@/components/staff/leave-balance-summary-table";

export const metadata = {
  title: "Leave Balance | Manager",
};

export default async function ManagerLeaveBalancePage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "MANAGER") {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true },
  });

  if (!user) {
    return (
      <div className="p-8">
        <p className="text-red-600">Manager record not found.</p>
      </div>
    );
  }

  const [leaveBalances, requests] = await Promise.all([
    prisma.leaveBalance.findMany({ where: { userId: session.user.id } }),
    prisma.leaveRequest.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Leave Balance"
        description="Review your own leave entitlement, used days, remaining balance, and leave details in the same layout as the staff Leave Balance page."
      />

      <LeaveBalanceSummaryTable leaveBalances={leaveBalances} requests={requests} />
    </div>
  );
}
