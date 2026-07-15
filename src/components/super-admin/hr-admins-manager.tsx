"use client";

import { useState, useTransition } from "react";
import { Plus, Key, Trash2, Power } from "lucide-react";
import {
  createHrAdmin,
  updateHrAdmin,
  deleteHrAdmin,
  resetHrAdminPassword,
  toggleHrAdminStatus,
  getHrAdminActivityLogs,
} from "@/app/actions/superAdmin/hrAdmins";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { HelperText } from "@/components/ui/helper-text";
import { validateMap } from '@/lib/validation';
import { formatDateTime } from "@/lib/utils";

type HrAdmin = {
  id: string;
  username: string;
  employeeId: string;
  email: string;
  name: string;
  phone: string | null;
  address: string | null;
  position: string | null;
  employmentType: string | null;
  basicSalary: number | null;
  joinDate: Date | null;
  role: string | null;
  isActive: boolean;
  createdAt: Date;
  hrPermissions: {
    canApproveLeave: boolean;
    canManageEmployees: boolean;
    canViewReports: boolean;
    canManagePolicies: boolean;
    canManageDepartments: boolean;
  } | null;
};

export function HrAdminsManager({ hrAdmins: initial }: { hrAdmins: HrAdmin[] }) {
  const [hrAdmins] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<HrAdmin | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);
  const [activityLogs, setActivityLogs] = useState<{ id: string; action: string; details: string | null; createdAt: Date }[]>([]);
  const [activityFor, setActivityFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const permFields = [
    { name: "canApproveLeave", label: "Approve Leave" },
    { name: "canManageEmployees", label: "Manage Employees" },
    { name: "canViewReports", label: "View Reports" },
    { name: "canManagePolicies", label: "Manage Policies" },
    { name: "canManageDepartments", label: "Manage Departments" },
  ] as const;

  function PermissionCheckboxes({ admin }: { admin?: HrAdmin | null }) {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {permFields.map((p) => (
          <label key={p.name} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name={p.name}
              defaultChecked={
                admin?.hrPermissions?.[p.name] ??
                (p.name !== "canManagePolicies" && p.name !== "canManageDepartments")
              }
              className="rounded"
            />
            {p.label}
          </label>
        ))}
      </div>
    );
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      // validate
      const fd = new FormData(e.currentTarget);
      const validation = {
        employeeId: { value: fd.get('employeeId'), validators: ['required' as const] },
        name: { value: fd.get('name'), validators: ['required' as const] },
        email: { value: fd.get('email'), validators: ['required' as const, 'email' as const] },
        phone: { value: fd.get('phone'), validators: [] },
        basicSalary: { value: fd.get('basicSalary'), validators: ['number' as const] },
        joinDate: { value: fd.get('joinDate'), validators: ['date' as const] },
      };
      const errs = validateMap(validation as any);
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        setError('Please fix the highlighted fields.');
        return;
      }
      try {
        const result = await createHrAdmin(new FormData(e.currentTarget));
        if (result?.temporaryPassword) {
          alert(`HR Admin created. Temporary password: ${result.temporaryPassword}`);
        }
        setShowForm(false);
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed");
      }
    });
  }

  function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    const fd = new FormData(e.currentTarget);
    setFieldErrors({});
    const validation = {
      name: { value: fd.get('name'), validators: ['required' as const] },
      email: { value: fd.get('email'), validators: ['required' as const, 'email' as const] },
      phone: { value: fd.get('phone'), validators: [] },
      position: { value: fd.get('position'), validators: ['required' as const] },
      basicSalary: { value: fd.get('basicSalary'), validators: ['number' as const] },
      joinDate: { value: fd.get('joinDate'), validators: ['date' as const] },
      employmentType: { value: fd.get('employmentType'), validators: ['required' as const] },
    };
    const errs = validateMap(validation as any);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted fields.');
      return;
    }
    fd.set("id", editing.id);
    fd.set("isActive", String(editing.isActive));
    startTransition(async () => {
      try {
        await updateHrAdmin(fd);
        setEditing(null);
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed");
      }
    });
  }

  async function loadActivity(id: string, name: string) {
    setActivityFor(name);
    const logs = await getHrAdminActivityLogs(id);
    setActivityLogs(logs);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-900">HR Admin Management</p>
          <p className="text-sm leading-6 text-slate-500 max-w-2xl">Create, edit, and manage HR administrator accounts with clarity and control.</p>
        </div>
        <Button className="h-11 px-5" onClick={() => { setShowForm(true); setEditing(null); }}>
          <Plus className="mr-2 h-4 w-4" />
          Create HR Admin
        </Button>
      </div>

      {error && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-5 py-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {(showForm || editing) && (
        <Card className="overflow-hidden shadow-sm border border-slate-200 rounded-3xl">
          <CardHeader className="border-b border-slate-200/70 bg-slate-50/80 px-6 py-5">
            <CardTitle className="text-lg">{editing ? "Edit HR Admin" : "New HR Admin"}</CardTitle>
          </CardHeader>
          <CardContent className="px-6 py-6">
            <form onSubmit={editing ? handleUpdate : handleCreate} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>User ID *</Label>
                  <Input
                    id="employeeId"
                    name="employeeId"
                    required
                    placeholder="e.g. HR-001"
                    className="uppercase"
                    defaultValue={editing?.employeeId ?? ''}
                  />
                  <HelperText className="text-[11px]">This will be used as the login username.</HelperText>
                </div>
                {!editing ? (
                  <div className="space-y-2">
                    <Label>Temporary Password</Label>
                    <Input name="password" type="password" placeholder="Leave blank to generate automatically" />
                  </div>
                ) : null}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Name *</Label>
                  <Input name="name" required defaultValue={editing?.name ?? ''} />
                </div>
                <div className="space-y-2">
                  <Label>Email *</Label>
                  <Input name="email" type="email" required defaultValue={editing?.email ?? ''} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input name="phone" placeholder="e.g. +94771234567" defaultValue={editing?.phone ?? ''} />
                </div>
                <div className="space-y-2">
                  <Label>Position / Job Title *</Label>
                  <Input name="position" required placeholder="e.g. HR Administrator" defaultValue={editing?.position ?? ''} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Address</Label>
                <Input name="address" placeholder="e.g. 123 Main St" defaultValue={editing?.address ?? ''} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Basic Salary *</Label>
                  <Input name="basicSalary" type="number" min="0" step="0.01" required placeholder="e.g. 300000" defaultValue={editing?.basicSalary ?? ''} />
                </div>
                <div className="space-y-2">
                  <Label>Employment Type *</Label>
                  <select name="employmentType" defaultValue={editing?.employmentType ?? 'Permanent'} required className="w-full rounded border px-3 py-2">
                    <option value="Permanent">Permanent</option>
                    <option value="Contract">Contract</option>
                    <option value="Probation">Probation</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Join Date *</Label>
                  <Input name="joinDate" type="date" required defaultValue={editing?.joinDate ? new Date(editing.joinDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)} />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <select name="role" defaultValue={editing?.role ?? 'HR_ADMIN'} className="w-full rounded border px-3 py-2">
                    <option value="HR_ADMIN">HR_ADMIN</option>
                    <option value="HR_HOD">HR_HOD</option>
                  </select>
                </div>
              </div>
              {/* HR Admins are automatically assigned to the Human Resources department */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
                <Label className="mb-3 block text-sm font-semibold text-slate-700">Permissions</Label>
                <PermissionCheckboxes admin={editing} />
              </div>
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 sm:flex-row sm:justify-end sm:items-center">
                <Button type="submit" disabled={pending} className="min-w-[100px]">Save</Button>
                <Button type="button" variant="outline" className="min-w-[100px]" onClick={() => { setShowForm(false); setEditing(null); }}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {resetId && (
        <Card className="overflow-hidden shadow-sm border border-slate-200 rounded-3xl">
          <CardHeader className="border-b border-slate-200/70 bg-slate-50/80 px-6 py-5">
            <CardTitle className="text-lg">Reset Password</CardTitle>
          </CardHeader>
          <CardContent className="px-6 py-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                fd.set("id", resetId);
                startTransition(async () => {
                  try {
                    await resetHrAdminPassword(fd);
                    setResetId(null);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Failed");
                  }
                });
              }}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="w-full sm:max-w-sm">
                <Input name="password" type="password" placeholder="New password (min 8 chars)" required minLength={8} className="w-full" />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button type="submit" disabled={pending} className="min-w-[100px]">Reset</Button>
                <Button type="button" variant="outline" className="min-w-[100px]" onClick={() => setResetId(null)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm p-4">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr className="text-left">
              <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">Name</th>
              <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">Email</th>
              <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">Status</th>
              <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {hrAdmins.map((admin) => (
              <tr key={admin.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-4 align-top font-medium text-slate-900">{admin.name}</td>
                <td className="px-4 py-4 align-top text-slate-700">{admin.email}</td>
                <td className="px-4 py-4 align-top">
                  <Badge variant={admin.isActive ? "success" : "danger"}>
                    {admin.isActive ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className="px-4 py-4 align-top">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button size="sm" variant="outline" className="min-w-[88px]" onClick={() => setEditing(admin)}>Edit</Button>
                    <Button size="sm" variant="outline" className="min-w-[44px]" onClick={() => setResetId(admin.id)}>
                      <Key className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-w-[44px]"
                      onClick={() =>
                        startTransition(() => toggleHrAdminStatus(admin.id, !admin.isActive).then(() => window.location.reload()))
                      }
                    >
                      <Power className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="outline" className="min-w-[88px]" onClick={() => loadActivity(admin.id, admin.name)}>
                      Logs
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="min-w-[44px]"
                      onClick={() => {
                        if (confirm("Delete this HR Admin?")) {
                          startTransition(() => deleteHrAdmin(admin.id).then(() => window.location.reload()));
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {activityFor && (
        <Card className="overflow-hidden shadow-sm border border-slate-200 rounded-3xl">
          <CardHeader className="border-b border-slate-200/70 bg-slate-50/80 px-6 py-5">
            <CardTitle className="text-lg">Activity Logs — {activityFor}</CardTitle>
          </CardHeader>
          <CardContent className="px-6 py-6">
            {activityLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No activity recorded</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {activityLogs.map((log) => (
                  <li key={log.id} className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-medium text-slate-900">{log.action}</span>
                      <p className="text-xs text-slate-500">{formatDateTime(log.createdAt)}</p>
                    </div>
                    {log.details && <p className="mt-2 text-slate-600">{log.details}</p>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
