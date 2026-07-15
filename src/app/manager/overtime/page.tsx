import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { createOvertime, cancelOvertime } from "@/app/actions/manager/overtime";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Overtime | Manager" };

export default async function ManagerOvertimePage({ searchParams }: { searchParams?: { staff?: string; startDate?: string; endDate?: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true } });
  const employees = manager?.headedDepartment
    ? await prisma.user.findMany({ where: { departmentId: manager.headedDepartment.id, id: { not: manager.id }, isActive: true }, select: { id: true, name: true, employeeId: true, position: true } })
    : [];

  const memberIds = employees.map((e) => e.id);
  const where: any = { userId: { in: memberIds } };
  if (searchParams?.staff) where.userId = searchParams.staff;
  if (searchParams?.startDate) where.startDateTime = { gte: new Date(searchParams.startDate) };
  if (searchParams?.endDate) where.endDateTime = { lte: new Date(searchParams.endDate) };

  const overtimes = memberIds.length
    ? await prisma.overtimeSchedule.findMany({ where, orderBy: { startDateTime: "desc" }, include: { user: true, manager: true } })
    : [];

  return (
    <div className="page-container">
      <Card>
        <CardContent>
          <form method="get" className="mb-4 flex gap-3 items-end">
            <div>
              <Label htmlFor="staff" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Staff</Label>
              <Select id="staff" name="staff" defaultValue="">
                <option value="">All staff</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.name} ({e.employeeId})</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="startDate" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">From</Label>
              <Input id="startDate" name="startDate" type="date" />
            </div>
            <div>
              <Label htmlFor="endDate" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">To</Label>
              <Input id="endDate" name="endDate" type="date" />
            </div>
            <div>
              <Button type="submit">Filter</Button>
            </div>
          </form>
          <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Overtime</p>
          <h1 className="mt-3 text-3xl font-semibold text-foreground">Assign overtime to team members</h1>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">Create, edit, view, or cancel overtime schedules. The system checks for overlapping approved leave and existing overtime.</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <form action={createOvertime} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="employeeId" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Staff</Label>
              <Select id="employeeId" name="employeeId" required>
                <option value="">Select staff...</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.employeeId}) - {e.position ?? "-"}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="date" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Overtime date</Label>
                <Input id="date" name="date" type="date" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="startTime" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Start time</Label>
                <Input id="startTime" name="startTime" type="time" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">End time</Label>
                <Input id="endTime" name="endTime" type="time" required />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="projectTitle" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Project title</Label>
              <Input id="projectTitle" name="projectTitle" type="text" placeholder="Enter project title (optional)" />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="default">Assign overtime</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <h2 className="text-lg font-semibold">Recent overtime schedules</h2>
          <div className="mt-4 space-y-3">
            {overtimes.length === 0 && <p className="text-sm text-muted-foreground">No overtime scheduled.</p>}
            {overtimes.map((ot) => (
              <div key={ot.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="font-medium">{ot.user.name} ({ot.user.employeeId})</div>
                  <div className="text-sm text-muted-foreground">{new Date(ot.startDateTime).toLocaleString()} — {new Date(ot.endDateTime).toLocaleString()} ({ot.totalHours}h) • {ot.status}</div>
                  {ot.projectTitle ? <div className="text-sm text-slate-500">Project: {ot.projectTitle}</div> : null}
                </div>
                <div className="flex gap-2">
                  <form action={cancelOvertime}>
                    <input type="hidden" name="id" value={ot.id} />
                    <Button type="submit" variant="destructive" size="sm">Cancel</Button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

