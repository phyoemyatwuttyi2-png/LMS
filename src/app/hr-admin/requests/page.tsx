import dynamic from "next/dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import { Card, CardContent } from "@/components/ui/card";
import ResignationSection from "@/components/hr-admin/ResignationSection";

const LeaveRequestActions = dynamic(
  () => import("@/components/role-pages/leave-request-actions").then((mod) => mod.LeaveRequestActions),
  { ssr: false }
);

export const metadata = {
  title: "HR Leave Requests | Skylark LMS",
};

export default async function HrAdminRequestsPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  const isHod = await isHrHeadOfDepartment(session);
  if (!isHod) return null;

  const leaveRequests = await prisma.leaveRequest.findMany({
    where: {
      status: "PENDING",
      user: { role: "HR_ADMIN" },
    },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });

  const resignations = await prisma.resignationRequest.findMany({
    where: {
      user: { role: { not: { in: ['MANAGER', 'HR_ADMIN'] } } },
    },
    orderBy: { createdAt: 'desc' },
    include: { user: true }
  });

  const requests = leaveRequests.map((request) => ({
    id: request.id,
    leaveType: request.leaveType,
    startDate: request.startDate.toISOString(),
    endDate: request.endDate.toISOString(),
    totalDays: request.totalDays,
    reason: request.reason,
    status: request.status,
    medicalDocument: request.medicalDocument ?? null,
    user: { name: request.user.name, email: request.user.email },
  }));

  const serialResignations = resignations.map((r) => ({
    id: r.id,
    user: r.user ? { id: r.user.id, name: r.user.name, email: r.user.email } : null,
    resignationDate: r.resignationDate.toISOString().slice(0, 10),
    reason: r.reason,
    status: r.status,
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Leave requests"
        description="Review and act on pending leave requests submitted by HR admins."
      />

      <Card>
        <CardContent>
          <LeaveRequestActions initialRequests={requests} />
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <ResignationSection resignations={serialResignations} />
        </CardContent>
      </Card>
    </div>
  );
}
