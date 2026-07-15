import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { normalizeEmploymentType } from "@/lib/leaveEntitlements";
import dynamic from "next/dynamic";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const AvatarUploader = dynamic(() => import("@/components/ui/avatar-uploader").then((m) => m.AvatarUploader), {
  ssr: false,
});

export const metadata = {
  title: "Staff Profile | Skylark LMS",
};

export default async function StaffProfilePage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "EMPLOYEE") return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { department: true },
  });

  if (!user) return null;

  return (
    <div className="page-container py-8">
      <div className="mb-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Staff Profile</p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Employee summary</h1>
          <p className="max-w-2xl text-sm leading-6 text-slate-600">View your profile information, department assignment, and employment details in one place.</p>
        </div>
      </div>

      <Card className="overflow-hidden rounded-[24px] border border-slate-200 shadow-sm">
        <CardContent className="p-6 md:p-8">
          <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
            <div className="space-y-6 rounded-[22px] border border-slate-200 bg-slate-50 p-6 text-center">
              <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-4xl font-semibold text-white shadow-lg shadow-sky-500/20">
                {user.profilePhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.profilePhoto} alt={user.name || 'Profile'} className="h-full w-full rounded-full object-cover" />
                ) : (
                  <span>{(user.name || user.username || 'U').split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase()}</span>
                )}
              </div>

              <div>
                <h2 className="text-2xl font-semibold text-slate-900">{user.name}</h2>
                <p className="mt-2 text-sm text-slate-500">{user.position ?? 'Employee'}</p>
                <p className="text-sm text-slate-500">{user.department?.name ?? 'No department assigned'}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Button href="/" variant="outline" className="w-full">Back</Button>
                <Button href="/change-password" variant="default" className="w-full">Change Password</Button>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex flex-col gap-2">
                <h3 className="text-lg font-semibold text-slate-900">Profile details</h3>
                <p className="text-sm text-slate-500">Essential account and employment information is shown below.</p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  ['Employee ID', user.employeeId],
                  ['Username', user.username],
                  ['Email', user.email],
                  ['Phone', user.phone ?? 'Not provided'],
                  ['Department', user.department?.name ?? 'No department'],
                  ['Position', user.position ?? 'Not assigned'],
                  ['Basic Salary', user.basicSalary != null ? `${user.basicSalary.toLocaleString()} Ks` : 'Not available'],
                  ['Employment Type', normalizeEmploymentType(user.employmentType) || 'Not specified'],
                  ['Joining Date', user.joinDate ? formatDate(user.joinDate) : 'Not available'],
                  ['Created At', user.createdAt ? formatDate(user.createdAt) : '—'],
                  ['Updated At', user.updatedAt ? formatDate(user.updatedAt) : '—'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs uppercase tracking-[0.28em] text-slate-400">{label}</p>
                    <p className="mt-2 text-base font-semibold text-slate-900">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
