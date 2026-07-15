import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/super-admin/page-header";
import { StaffLeaveHistoryPanel } from "@/components/staff/staff-leave-history-panel";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Recent Leave Activities | Skylark LMS",
};

export default async function StaffLeaveHistoryPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "EMPLOYEE") redirect("/login");

  const requests = await prisma.leaveRequest.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      leaveType: true,
      startDate: true,
      endDate: true,
      totalDays: true,
      reason: true,
      status: true,
      managerNotes: true,
      rejectionReason: true,
      rejectionRemarks: true,
        reviewedAt: true,
        reviewedBy: true,
      createdAt: true,
      manager: { select: { id: true, name: true } },
    },
  });

  // Serialize dates to strings for client component
  const serialized = requests.map((r) => ({
    ...r,
    startDate: r.startDate.toISOString(),
    endDate: r.endDate.toISOString(),
    createdAt: r.createdAt.toISOString(),
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
  }));

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link
        href="/staff/leave"
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Apply for Leave
      </Link>

      <PageHeader
        title="Recent Leave Activities"
        description="Track all your leave requests — view status, dates, and manager responses in one place."
      />
      <StaffLeaveHistoryPanel initialRequests={serialized} />
    </div>
  );
}
