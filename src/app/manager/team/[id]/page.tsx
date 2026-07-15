import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import dynamic from "next/dynamic";
import { formatDate } from "@/lib/utils";

const AvatarUploader = dynamic(() => import("@/components/ui/avatar-uploader").then((m) => m.AvatarUploader), {
  ssr: false,
});

export default async function TeamMemberPage({ params }: { params: { id: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) return null;

  const manager = session.user.role === 'MANAGER'
    ? await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true } })
    : null;

  const user = await prisma.user.findUnique({ where: { id: params.id }, include: { department: true } });
  if (!user) return null;

  // authorization: allow if manager and same department, or HR/SUPER_ADMIN
  if (session.user.role === 'MANAGER') {
    const deptId = manager?.headedDepartment?.id;
    if (!deptId || user.departmentId !== deptId) return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12">
      <div className="w-full max-w-3xl surface-panel p-8">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-secondary-foreground">Profile photo</p>
            <div className="mt-2">
              {/* @ts-ignore */}
              <AvatarUploader src={user.profilePhoto ?? null} size={80} />
            </div>
          </div>
        </div>

        <div className="mt-8 space-y-4 text-foreground">
          <p><span className="font-medium text-foreground">Employee ID:</span> {user.employeeId}</p>
          <p><span className="font-medium text-foreground">Name:</span> {user.name}</p>
          <p><span className="font-medium text-foreground">Email:</span> {user.email}</p>
          <p><span className="font-medium text-foreground">Phone:</span> {user.phone ?? "Not provided"}</p>
          <p><span className="font-medium text-foreground">Department:</span> {user.department?.name ?? "No department"}</p>
          <p><span className="font-medium text-foreground">Position:</span> {user.position ?? "Not assigned"}</p>
          <p><span className="font-medium text-foreground">Basic Salary:</span> {user.basicSalary != null ? `${user.basicSalary.toLocaleString()} Ks` : "Not available"}</p>
          <p><span className="font-medium text-foreground">Joining Date:</span> {user.joinDate ? formatDate(user.joinDate) : "Not available"}</p>
        </div>
      </div>
    </div>
  );
}
