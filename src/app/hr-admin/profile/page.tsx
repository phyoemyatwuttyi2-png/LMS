import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
// Resignation form removed from profile view
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = {
  title: "HR Profile | Skylark LMS",
};

export default async function HrProfilePage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return null;

  function fmt(d?: Date | string | null) {
    if (!d) return "—";
    try {
      const dt = typeof d === "string" ? new Date(d) : d;
      return dt.toISOString().split("T")[0];
    } catch (e) {
      return String(d);
    }
  }

  return (
    <div className="page-container">
      <div className="mb-4">
        <p className="text-sm uppercase tracking-[0.35em] text-slate-500">HR Profile</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Employee details</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Review personal and employment details for the HR administrator account.</p>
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
                <p className="mt-2 text-sm text-slate-500">{user.position ?? 'HR Administrator'}</p>
                <p className="text-sm text-slate-500">{user.departmentName ?? 'Human Resources'}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Button href="/hr-admin/dashboard" variant="outline" className="w-full">Back</Button>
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
                  ['User ID', user.employeeId ?? user.username],
                  ['Username', user.username],
                  ['Email', user.email],
                  ['Phone', user.phone ?? '—'],
                  ['Employment Type', user.employmentType ?? '—'],
                  ['Basic Salary', user.basicSalary != null ? user.basicSalary : '—'],
                  ['Status', `${user.isActive ? 'Active' : 'Inactive'} / ${user.status}`],
                  ['Join Date', fmt(user.joinDate)],
                  ['Address', user.address ?? '—'],
                  ['Created At', fmt(user.createdAt)],
                  ['Updated At', fmt(user.updatedAt)],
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
