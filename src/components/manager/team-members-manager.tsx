"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import TeamMemberProfile from "./TeamMemberProfile";

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  position: string | null;
  departmentName: string | null;
  status: string;
  phone: string | null;
  joinDate?: string | null;
};

const statusVariantMap: Record<string, "success" | "warning" | "danger" | "muted"> = {
  ACTIVE: "success",
  INACTIVE: "muted",
  TERMINATED: "danger",
  PENDING: "warning",
};

export default function TeamMembersManager({ members }: { members: TeamMember[] }) {
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [profileOpenId, setProfileOpenId] = useState<string | null>(null);

  const departments = useMemo(
    () => ["ALL", ...Array.from(new Set(members.map((member) => member.departmentName || "Unassigned")))],
    [members]
  );

  const statuses = useMemo(
    () => ["ALL", ...Array.from(new Set(members.map((member) => member.status)))],
    [members]
  );

  const filteredMembers = useMemo(
    () =>
      members.filter((member) => {
        const query = search.trim().toLowerCase();
        const matchesSearch =
          !query ||
          member.name.toLowerCase().includes(query) ||
          member.employeeId.toLowerCase().includes(query) ||
          member.email.toLowerCase().includes(query) ||
          (member.position?.toLowerCase().includes(query) ?? false) ||
          (member.departmentName?.toLowerCase().includes(query) ?? false);

        const matchesDepartment = department === "ALL" || (member.departmentName ?? "Unassigned") === department;
        const matchesStatus = status === "ALL" || member.status === status;

        return matchesSearch && matchesDepartment && matchesStatus;
      }),
    [members, search, department, status]
  );

  const activeCount = members.filter((member) => member.status === "ACTIVE").length;
  const inactiveCount = members.filter((member) => member.status !== "ACTIVE").length;

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm shadow-slate-900/5">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="text-sm uppercase tracking-[0.3em] text-slate-500">Team overview</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Direct reports</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Browse your team in a clean, professional layout with search and quick filters.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-center">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Total</p>
              <p className="mt-2 text-2xl font-semibold text-slate-950">{members.length}</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-center">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Active</p>
              <p className="mt-2 text-2xl font-semibold text-slate-950">{activeCount}</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-center">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Inactive</p>
              <p className="mt-2 text-2xl font-semibold text-slate-950">{inactiveCount}</p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, employee ID, email, position, or department"
              className="pl-11"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select value={department} onChange={(event) => setDepartment(event.target.value)} className="w-full">
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </Select>
            <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full">
              {statuses.map((stat) => (
                <option key={stat} value={stat}>
                  {stat}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <p className="text-sm font-semibold text-slate-950">Team directory</p>
            <p className="text-sm text-slate-600">{filteredMembers.length} member(s) match your filters.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => { setSearch(""); setDepartment("ALL"); setStatus("ALL"); }}>
            Reset filters
          </Button>
        </div>

        <div className="overflow-x-auto">
          {filteredMembers.length > 0 ? (
            <table className="min-w-full border-separate border-spacing-0 text-left hidden md:table">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-6 py-4 text-xs font-semibold uppercase tracking-[0.3em]">Employee</th>
                  <th className="px-6 py-4 text-xs font-semibold uppercase tracking-[0.3em]">Position</th>
                  <th className="px-6 py-4 text-xs font-semibold uppercase tracking-[0.3em]">Department</th>
                  <th className="px-6 py-4 text-xs font-semibold uppercase tracking-[0.3em]">Email</th>
                  <th className="px-6 py-4 text-xs font-semibold uppercase tracking-[0.3em]">Status</th>
                  <th className="px-6 py-4 text-xs font-semibold uppercase tracking-[0.3em]">Joined</th>
                  <th className="px-6 py-4 text-xs font-semibold uppercase tracking-[0.3em]">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map((member) => (
                  <tr key={member.id} className="border-t border-slate-200 last:border-b">
                    <td className="px-6 py-5 align-top">
                      <div className="font-semibold text-slate-950">{member.name}</div>
                      <div className="mt-1 text-sm text-slate-600">{member.employeeId}</div>
                    </td>
                    <td className="px-6 py-5 align-top text-slate-700">{member.position || "—"}</td>
                    <td className="px-6 py-5 align-top text-slate-700">{member.departmentName || "Unassigned"}</td>
                    <td className="px-6 py-5 align-top text-slate-700">{member.email}</td>
                    <td className="px-6 py-5 align-top">
                      <Badge variant={statusVariantMap[member.status] ?? "muted"}>{member.status}</Badge>
                    </td>
                    <td className="px-6 py-5 align-top text-slate-700">{member.joinDate ? new Date(member.joinDate).toLocaleDateString() : "—"}</td>
                    <td className="px-6 py-5 align-top text-right">
                      <div className="flex justify-end">
                        <Button size="sm" onClick={() => setProfileOpenId(member.id)}>Profile</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              {members.length > 0 ? (
                <>
                  No team members match your current search or filters.
                </>
              ) : (
                <>
                  No team members are currently assigned to your department.
                  <div className="mt-3 text-slate-400">Check your department assignment or ask HR to assign staff to your team.</div>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-4 md:hidden">
        {filteredMembers.map((member) => (
          <article key={member.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-lg font-semibold text-slate-950">{member.name}</div>
                <div className="mt-1 text-sm text-slate-600">{member.employeeId}</div>
              </div>
              <Badge variant={statusVariantMap[member.status] ?? "muted"}>{member.status}</Badge>
            </div>
            <div className="mt-4 grid gap-3 text-sm text-slate-600">
              <div>
                <div className="font-medium text-slate-900">Position</div>
                <div>{member.position || "—"}</div>
              </div>
              <div>
                <div className="font-medium text-slate-900">Department</div>
                <div>{member.departmentName || "Unassigned"}</div>
              </div>
              <div>
                <div className="font-medium text-slate-900">Email</div>
                <div>{member.email}</div>
              </div>
              <div>
                <div className="font-medium text-slate-900">Joined</div>
                <div>{member.joinDate ? new Date(member.joinDate).toLocaleDateString() : "—"}</div>
              </div>
            </div>
            <div className="mt-4 flex">
              <Button size="sm" onClick={() => setProfileOpenId(member.id)}>Profile</Button>
            </div>
          </article>
        ))}
      </div>

      <TeamMemberProfile id={profileOpenId} open={Boolean(profileOpenId)} onClose={() => setProfileOpenId(null)} />
    </div>
  );
}
