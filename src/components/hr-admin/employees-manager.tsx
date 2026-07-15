"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Filter,
  User,
  Mail,
  Building2,
  Calendar,
  MapPin,
  Phone,
  Shield,
  Activity,
  Pencil,
  Trash2,
  Eye,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { createEmployee, updateEmployee, deleteEmployee, reactivateEmployee } from "@/app/actions/hr-admin/employees";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { HelperText } from "@/components/ui/helper-text";
import { validateMap } from "@/lib/validation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";

type Employee = {
  id: string;
  employeeId: string;
  username: string;
  email: string;
  phone: string | null;
  address: string | null;
  name: string;
  position: string | null;
  departmentName: string | null;
  departmentId: string | null;
  employmentType: string | null;
  basicSalary?: number | null;
  role: string;
  status: string;
  isActive: boolean;
  joinDate: string | Date | null;
  department: { id: string; name: string } | null;
  leaveBalances?: { leaveType: string; allocatedDays: number; remainingDays: number; usedDays: number }[];
  resignationRequests?: { id: string }[];
};

type Department = {
  id: string;
  name: string;
};

type ModalMode = "add" | "view" | "edit" | "delete" | null;

export function EmployeesManager({
  employees: initialEmployees,
  departments,
  currentUserId,
}: {
  employees: Employee[];
  departments: Department[];
  currentUserId?: string | null;
}) {
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const [modal, setModal] = useState<ModalMode>(null);
  const [selected, setSelected] = useState<Employee | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [blacklistModalOpen, setBlacklistModalOpen] = useState(false);
  const [blacklistTarget, setBlacklistTarget] = useState<Employee | null>(null);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [blacklistFile, setBlacklistFile] = useState<File | null>(null);
  const [blacklistError, setBlacklistError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Statistics
  const totalCount = employees.length;
  const activeCount = employees.filter((e) => e.isActive).length;
  const inactiveCount = employees.filter((e) => e.status === "INACTIVE").length;

  // Filtered employees
  const filtered = employees.filter((e) => {
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      e.name.toLowerCase().includes(q) ||
      e.employeeId.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      (e.position?.toLowerCase().includes(q) ?? false);

    const matchDept = deptFilter === "ALL" || e.departmentId === deptFilter;
    const matchStatus = statusFilter === "ALL" || e.status === statusFilter;

    const matchRole = roleFilter === "ALL" || e.role === roleFilter;

    return matchSearch && matchDept && matchStatus && matchRole;
  });

  function closeModal() {
    setModal(null);
    setSelected(null);
    setError(null);
    setNotice(null);
  }

  function openBlacklistModal(employee: Employee) {
    setBlacklistTarget(employee);
    setBlacklistReason("");
    setBlacklistFile(null);
    setBlacklistError(null);
    setBlacklistModalOpen(true);
  }

  function closeBlacklistModal() {
    setBlacklistModalOpen(false);
    setBlacklistTarget(null);
    setBlacklistReason("");
    setBlacklistFile(null);
    setBlacklistError(null);
  }

  async function handleBlacklistSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!blacklistTarget) return;

    if (!blacklistFile) {
      setBlacklistError("Please upload a related file or photo.");
      return;
    }

    setBlacklistError(null);
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.append("userId", blacklistTarget.id);
        formData.append("reason", blacklistReason);
        formData.append("attachment", blacklistFile);

        const response = await fetch("/api/hr-admin/blacklist/add", {
          method: "POST",
          body: formData,
        });

        const data = await response.json();
        if (!response.ok || data?.error) {
          throw new Error(data?.error ?? "Failed to add employee to blacklist.");
        }

        setSuccess(`Employee "${blacklistTarget.name}" was blacklisted.`);
        setEmployees((prev) => prev.filter((employee) => employee.id !== blacklistTarget.id));
        closeBlacklistModal();
      } catch (err) {
        setBlacklistError(err instanceof Error ? err.message : "Failed to add employee to blacklist.");
      }
    });
  }

  useEffect(() => {
    setEmployees(initialEmployees);
  }, [initialEmployees]);

  function openAdd() {
    setSelected(null);
    setError(null);
    setNotice(null);
    setModal("add");
  }

  function openView(employee: Employee) {
    setSelected(employee);
    setModal("view");
  }

  function openEdit(employee: Employee) {
    setSelected(employee);
    setError(null);
    setNotice(null);
    setModal("edit");
  }

  function openDelete(employee: Employee) {
    setSelected(employee);
    setError(null);
    setModal("delete");
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const validation = {
      employeeId: { value: fd.get('employeeId'), validators: ['required' as const] },
      name: { value: fd.get('name'), validators: ['required' as const] },
      email: { value: fd.get('email'), validators: ['required' as const, 'email' as const] },
      phone: { value: fd.get('phone'), validators: [] },
      password: { value: fd.get('password'), validators: [] },
      departmentId: { value: fd.get('departmentId'), validators: [] },
      basicSalary: { value: fd.get('basicSalary'), validators: ['number' as const] },
      joinDate: { value: fd.get('joinDate'), validators: ['date' as const] },
    };
    const errs = validateMap(validation as any);
    const passwordValue = (fd.get('password') as string)?.trim();
    const departmentId = (fd.get('departmentId') as string)?.trim() || "";
    if (passwordValue && passwordValue.length > 0 && passwordValue.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    }
    if (departments.length > 0 && !departmentId) {
      errs.departmentId = 'Please choose a department for the employee.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted fields.');
      return;
    }
    startTransition(async () => {
      try {
        const result = await createEmployee(fd);
        setSuccess(`Employee created successfully.`);
        setNotice(`Employee account created successfully.\nUser ID: ${result.employeeId}\nTemporary password: ${result.temporaryPassword}`);
        if (result.employee) {
          setEmployees((prev) => [
            ...prev,
            {
              ...result.employee,
              department: null,
              departmentName: result.employee.departmentName ?? null,
              leaveBalances: [],
              resignationRequests: [],
              status: result.employee.status ?? "ACTIVE",
              isActive: result.employee.isActive ?? true,
            },
          ]);
        }
        closeModal();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create employee");
      }
    });
  }

  function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const validation = {
      email: { value: fd.get('email'), validators: ['required' as const, 'email' as const] },
      phone: { value: fd.get('phone'), validators: [] },
      password: { value: fd.get('password'), validators: [] },
      basicSalary: { value: fd.get('basicSalary'), validators: ['number' as const] },
      joinDate: { value: fd.get('joinDate'), validators: ['date' as const] },
    };
    const errs = validateMap(validation as any);
    const passwordValue = (fd.get('password') as string)?.trim();
    if (passwordValue && passwordValue.length > 0 && passwordValue.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted fields.');
      return;
    }
    const departmentId = (fd.get("departmentId") as string)?.trim() || "";
    const updatedDepartment = departments.find((d) => d.id === departmentId)?.name ?? null;
    const updatedEmployeeData = {
      email: (fd.get("email") as string)?.trim().toLowerCase(),
      phone: (fd.get("phone") as string)?.trim() || null,
      address: (fd.get("address") as string)?.trim() || null,
      position: (fd.get("position") as string)?.trim(),
      departmentId: departmentId || null,
      departmentName: updatedDepartment,
      employmentType: (fd.get("employmentType") as string)?.trim(),
      basicSalary: parseFloat(((fd.get("basicSalary") as string) ?? "").replace(/,/g, "")) || null,
      role: (fd.get("role") as string)?.trim() || "EMPLOYEE",
      // Determine status from form (new `status` field). Fallback to legacy `isActive` if present.
      status: (fd.get("status") as string) ?? ((fd.get("isActive") as string) === "true" ? "ACTIVE" : "INACTIVE"),
      isActive: ((fd.get("status") as string) ?? ((fd.get("isActive") as string) === "true" ? "ACTIVE" : "INACTIVE")) === "ACTIVE",
      joinDate: (fd.get("joinDate") as string)?.trim(),
    };

    startTransition(async () => {
      try {
        await updateEmployee(selected.id, fd);
        // compute changed fields for notice
        const old = selected;
        const changes: string[] = [];
        function addChange(label: string, oldVal: any, newVal: any) {
          if ((oldVal ?? "") !== (newVal ?? "")) {
            changes.push(`${label}: ${oldVal ?? "—"} → ${newVal ?? "—"}`);
          }
        }

        addChange("Email", old.email, updatedEmployeeData.email);
        addChange("Phone", old.phone ?? "—", updatedEmployeeData.phone ?? "—");
        addChange("Address", old.address ?? "—", updatedEmployeeData.address ?? "—");
        addChange("Position", old.position ?? "—", updatedEmployeeData.position ?? "—");
        addChange("Department", old.departmentName ?? "Unassigned", updatedEmployeeData.departmentName ?? "Unassigned");
        addChange("Employment Type", old.employmentType ?? "—", updatedEmployeeData.employmentType ?? "—");
        addChange("Basic Salary", old.basicSalary ?? "—", updatedEmployeeData.basicSalary ?? "—");
        addChange("Role", old.role ?? "—", updatedEmployeeData.role ?? "—");
        addChange("Status", old.status ?? (old.isActive ? "ACTIVE" : "INACTIVE"), updatedEmployeeData.status ?? (updatedEmployeeData.isActive ? "ACTIVE" : "INACTIVE"));
        addChange(
          "Join Date",
          old.joinDate ? formatDate(old.joinDate) : "—",
          updatedEmployeeData.joinDate ? formatDate(updatedEmployeeData.joinDate) : "—"
        );

        setEmployees((prev) =>
          prev.map((employee) =>
                employee.id === selected.id
              ? {
                  ...employee,
                  ...updatedEmployeeData,
                  status: updatedEmployeeData.status ?? (updatedEmployeeData.isActive ? "ACTIVE" : "INACTIVE"),
                }
              : employee
          )
        );

        setSuccess("Employee updated successfully.");
        if (changes.length > 0) {
          setNotice(changes.join("\n"));
        } else {
          setNotice(null);
        }

        closeModal();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update employee");
      }
    });
  }

  function handleDeleteConfirm() {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      try {
        await deleteEmployee(selected.id);
        setEmployees((prev) =>
          prev.map((e) => (e.id === selected.id ? { ...e, isActive: false, status: "TERMINATED" } : e))
        );
        setSuccess(`Employee "${selected.name}" has been deactivated and marked as terminated.`);
        closeModal();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to deactivate employee");
      }
    });
  }

  const EmployeeForm = ({ isEdit }: { isEdit: boolean }) => (
    <form onSubmit={isEdit ? handleUpdate : handleCreate} className="flex flex-col h-full">
      <div className="max-h-[70vh] overflow-auto pr-2 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="employeeId">User ID *</Label>
          <Input
            id="employeeId"
            name="employeeId"
            required
            defaultValue={selected?.employeeId}
            readOnly={isEdit}
            placeholder="e.g. EMP-1005"
            className="uppercase"
          />
          {isEdit && <HelperText className="text-[11px]">Employee ID is read-only and cannot be changed.</HelperText>}
          {!isEdit && <HelperText className="text-[11px]">This will be used as the login username.</HelperText>}
          {fieldErrors.employeeId && <p className="text-xs text-destructive">{fieldErrors.employeeId}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">Full Name *</Label>
          <Input
            id="name"
            name="name"
            required
            defaultValue={selected?.name}
            readOnly={isEdit}
            placeholder="e.g. Michael Scott"
          />
          {isEdit && <p className="text-[11px] text-muted-foreground">Name cannot be changed after creation.</p>}
          {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="email">Email Address *</Label>
          <Input id="email" type="email" name="email" required defaultValue={selected?.email} placeholder="e.g. michael@dundermifflin.com" />
          {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone Number</Label>
          <Input id="phone" name="phone" defaultValue={selected?.phone ?? ""} placeholder="e.g. +94771234567" />
          {fieldErrors.phone && <p className="text-xs text-destructive">{fieldErrors.phone}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Address</Label>
        <Textarea id="address" name="address" rows={2} defaultValue={selected?.address ?? ""} placeholder="e.g. 1725 Slough Avenue, Scranton" />
        {fieldErrors.address && <p className="text-xs text-destructive">{fieldErrors.address}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="departmentId">Department{!isEdit && departments.length > 0 ? ' *' : ''}</Label>
          <Select
            id="departmentId"
            name="departmentId"
            defaultValue={selected?.departmentId ?? ""}
            required={!isEdit && departments.length > 0}
          >
            <option value="">{departments.length > 0 ? "Select a department" : "Unassigned"}</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          {fieldErrors.departmentId && <p className="text-xs text-destructive">{fieldErrors.departmentId}</p>}
          {!isEdit && departments.length > 0 && (
            <HelperText className="text-[11px]">Select the employee's department before creating the profile.</HelperText>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="position">Position / Job Title *</Label>
          <Input id="position" name="position" required defaultValue={selected?.position ?? ""} placeholder="e.g. Regional Manager" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="basicSalary">Basic Salary *</Label>
          <Input
            id="basicSalary"
            name="basicSalary"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={selected?.basicSalary ?? ""}
            placeholder="e.g. 300000"
          />
          {fieldErrors.basicSalary && <p className="text-xs text-destructive">{fieldErrors.basicSalary}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="employmentType">Employment Type *</Label>
          <Select id="employmentType" name="employmentType" defaultValue={selected?.employmentType ?? "Permanent"} required>
            <option value="Permanent">Permanent</option>
            <option value="Contract">Contract</option>
            <option value="Probation">Probation</option>
            
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="role">System Access Role *</Label>
          <Select id="role" name="role" defaultValue={selected?.role ?? "EMPLOYEE"} required>
            <option value="EMPLOYEE">Employee</option>
            <option value="MANAGER">Manager</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="joinDate">Join Date *</Label>
          <Input
            id="joinDate"
            type="date"
            name="joinDate"
            required
            defaultValue={
              selected?.joinDate
                ? new Date(selected.joinDate).toISOString().split("T")[0]
                : new Date().toISOString().split("T")[0]
            }
          />
        </div>
        <div className="space-y-2">
          {isEdit ? (
            <>
              <Label htmlFor="status">Status *</Label>
              <Select id="status" name="status" defaultValue={selected?.status ?? (selected?.isActive ? "ACTIVE" : "INACTIVE") }>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="RESIGNED">Resigned</option>
              </Select>
            </>
          ) : (
            <>
              <Label htmlFor="password">Temporary Password</Label>
              <Input id="password" name="password" placeholder="Leave blank to generate automatically" />
              {fieldErrors.password && <p className="text-xs text-destructive">{fieldErrors.password}</p>}
            </>
          )}
        </div>
      </div>

      {isEdit && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
          <Label htmlFor="password">Reset Password</Label>
          <Input id="password" name="password" placeholder="Leave blank to keep current password" />
          {fieldErrors.password && <p className="text-xs text-destructive">{fieldErrors.password}</p>}
          <p className="text-[11px] text-muted-foreground">Provide a new password if the employee needs a reset.</p>
        </div>
      )}

      {error && (
        <Alert variant="error" title="Error" className="mb-4">
          {error}
        </Alert>
      )}
      </div>

      <div className="sticky bottom-0 bg-white/80 backdrop-blur-sm border-t pt-3 flex justify-end gap-2 p-4">
        <Button type="button" variant="outline" onClick={closeModal}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : isEdit ? "Save changes" : "Create employee"}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      {notice && (
        <div className="mb-4">
          <Alert variant="info" title="Changed fields" onClose={() => setNotice(null)}>
            <div className="whitespace-pre-line text-sm">{notice}</div>
          </Alert>
        </div>
      )}

      {success && (
        <Alert variant="success" title="Success" onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      {/* Stats Cards */}
      <div className="grid gap-5 sm:grid-cols-3">
        <Card className="shadow-sm">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold">Total Staff</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{totalCount}</p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-sky-50 flex items-center justify-center text-sky-600">
              <User className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-emerald-500 font-semibold">Active</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{activeCount}</p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-rose-500 font-semibold">Inactive</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{inactiveCount}</p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600">
              <XCircle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="overflow-hidden shadow-sm">
        <CardContent className="p-0">
          <div className="flex flex-col gap-4 border-b bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative max-w-sm flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name, ID, email, position..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10 pl-9"
                />
              </div>
              <div className="relative w-full sm:w-44">
                <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="h-10 pl-9"
                >
                  <option value="ALL">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="relative w-full sm:w-36">
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active Only</option>
                  <option value="INACTIVE">Inactive Only</option>
                  <option value="RESIGNED">Resigned Only</option>
                </Select>
              </div>
              <div className="relative w-full sm:w-36">
                <Select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-10"
                >
                  <option value="ALL">All Roles</option>
                  <option value="EMPLOYEE">Employee</option>
                  <option value="MANAGER">Manager</option>
                  <option value="HR_ADMIN">HR Admin</option>
                </Select>
              </div>
            </div>
            <Button onClick={openAdd} className="h-10">
              <Plus className="mr-2 h-4 w-4" />
              Add employee
            </Button>
          </div>

          {/* Employee Table */}
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead className="bg-secondary text-secondary-foreground font-semibold">
                <tr>
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">User ID</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Department</th>
                  <th className="px-6 py-4">Position</th>
                  <th className="px-6 py-4">Salary</th>
                  <th className="px-6 py-4">Employment</th>
                  <th className="px-6 py-4">Join Date</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-slate-500">
                      <User className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                      <p className="font-semibold text-slate-700">No employees found</p>
                      <p className="mt-1 text-xs text-slate-500">Try adjusting the search query or filters.</p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/40 transition-colors">
                      <td className="px-6 py-4 font-medium text-slate-900">{emp.name}</td>
                      <td className="px-6 py-4 text-xs font-semibold text-slate-500">{emp.employeeId}</td>
                      <td className="px-6 py-4 text-slate-500">{emp.email}</td>
                      <td className="px-6 py-4 text-slate-600">{emp.department?.name ?? emp.departmentName ?? "Unassigned"}</td>
                      <td className="px-6 py-4 text-slate-600">{emp.position ?? "—"}</td>
                      <td className="px-6 py-4 text-slate-600">{emp.basicSalary != null ? `${emp.basicSalary.toLocaleString()} Ks` : "—"}</td>
                      <td className="px-6 py-4">
                        <Badge variant="muted">{emp.employmentType ?? "—"}</Badge>
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        {emp.joinDate ? formatDate(emp.joinDate) : "—"}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={
                          emp.status === "RESIGNED" ? "danger" :
                          emp.resignationRequests && emp.resignationRequests.length > 0 ? "danger" :
                          emp.status === "ACTIVE" ? "success" : emp.status === "INACTIVE" ? "muted" : "danger"
                        }>
                          {emp.status === "RESIGNED" ? "Resigned" :
                            emp.resignationRequests && emp.resignationRequests.length > 0 ? "Resigned" :
                            emp.status === "ACTIVE" ? "Active" : emp.status === "INACTIVE" ? "Inactive" : emp.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-1.5">
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => openView(emp)} title="View Profile">
                            <Eye className="h-4 w-4 text-slate-500 hover:text-slate-900" />
                          </Button>
                          {emp.role !== "HR_ADMIN" && emp.id !== currentUserId && (
                            <>
                              <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => openEdit(emp)} title="Edit Profile">
                                <Pencil className="h-4 w-4 text-sky-600 hover:text-sky-800" />
                              </Button>
                              {!emp.isActive && (
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => {
                                  startTransition(async () => {
                                    try {
                                      await reactivateEmployee(emp.id);
                                      setEmployees((prev) => prev.map((e) => (e.id === emp.id ? { ...e, isActive: true, status: "ACTIVE" } : e)));
                                      setSuccess(`Employee "${emp.name}" has been reactivated.`);
                                    } catch (err) {
                                      setError(err instanceof Error ? err.message : "Failed to reactivate employee");
                                    }
                                  });
                                }} title="Reactivate Employee">
                                  <CheckCircle className="h-4 w-4 text-emerald-600 hover:text-emerald-800" />
                                </Button>
                              )}
                              {(emp.status === "RESIGNED" || emp.status === "INACTIVE") && (
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => openBlacklistModal(emp)} title="Add to Blacklist">
                                  <Shield className="h-4 w-4 text-rose-600 hover:text-rose-800" />
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => openDelete(emp)} title="Delete Employee">
                                <Trash2 className="h-4 w-4 text-rose-600 hover:text-rose-800" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t bg-slate-50/60 px-6 py-3 text-xs text-slate-500">
            Showing {filtered.length} of {employees.length} employees
          </div>
        </CardContent>
      </Card>

      {/* CREATE MODAL */}
      <Dialog open={modal === "add"} onClose={closeModal} title="Add New Employee" description="Enter the employee details. They can log in immediately with their User ID and temporary password." size="lg">
        <EmployeeForm isEdit={false} />
      </Dialog>

      <Dialog open={blacklistModalOpen} onClose={closeBlacklistModal} title="Blacklist Employee" description={blacklistTarget ? `Upload a file or photo for ${blacklistTarget.name} and confirm blacklisting.` : undefined} size="lg">
        <form className="space-y-6" onSubmit={handleBlacklistSubmit}>
          <div className="space-y-4">
            <div>
              <Label htmlFor="blacklistAttachment">Supporting file or photo</Label>
              <input
                id="blacklistAttachment"
                type="file"
                accept="image/*,.pdf,.doc,.docx"
                onChange={(e) => setBlacklistFile(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
              />
            </div>

            <div>
              <Label htmlFor="blacklistReason">Reason</Label>
              <Textarea
                id="blacklistReason"
                value={blacklistReason}
                onChange={(e) => setBlacklistReason(e.target.value)}
                placeholder="Optional comment for audit and reference"
                className="mt-2"
              />
            </div>

            {blacklistError && <Alert variant="destructive">{blacklistError}</Alert>}
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={closeBlacklistModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Add to Blacklist
            </Button>
          </div>
        </form>
      </Dialog>

      {/* EDIT MODAL */}
      <Dialog open={modal === "edit"} onClose={closeModal} title="Edit Employee Details" description={selected ? `Update details for ${selected.name}` : undefined} size="lg">
        <EmployeeForm isEdit={true} />
      </Dialog>

      {/* VIEW MODAL */}
      <Dialog open={modal === "view"} onClose={closeModal} title="Employee Details" size="lg">
        {selected && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b pb-4">
              <div className="h-16 w-16 rounded-full bg-gradient-to-tr from-sky-400 to-sky-600 flex items-center justify-center text-white text-2xl font-bold shadow-md">
                {selected.name.charAt(0)}
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">{selected.name}</h3>
                <p className="text-sm text-slate-500">{selected.position || "No position"} | {selected.departmentName || "Unassigned department"}</p>
                <Badge className="mt-1" variant={selected.role === "HR_ADMIN" ? "success" : selected.role === "MANAGER" ? "accent" : "muted"}>
                  {selected.role}
                </Badge>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 text-sm">
              <div className="flex items-start gap-2.5">
                <User className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-700">User ID</p>
                  <p className="text-slate-600">{selected.employeeId}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-700">Email Address</p>
                  <p className="text-slate-600">{selected.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-700">Phone</p>
                  <p className="text-slate-600">{selected.phone || "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-700">Address</p>
                  <p className="text-slate-600 whitespace-pre-wrap">{selected.address || "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Building2 className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-700">Employment Details</p>
                  <p className="text-slate-600">{selected.employmentType} position</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-slate-500">₭</span>
                <div>
                  <p className="font-semibold text-slate-700">Basic Salary</p>
                  <p className="text-slate-600">{selected.basicSalary != null ? `${selected.basicSalary.toLocaleString()} Ks` : "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-700">Join Date</p>
                  <p className="text-slate-600">{selected.joinDate ? formatDate(selected.joinDate) : "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Activity className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-700">Status</p>
                  <span className={selected.isActive ? "text-emerald-600 font-semibold" : "text-rose-600 font-semibold"}>
                    {selected.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </div>

            {/* Leave Balance List */}
            {selected.leaveBalances && selected.leaveBalances.length > 0 && (
              <div className="border-t pt-4">
                <h4 className="font-semibold text-slate-900 mb-3 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-sky-600" />
                  Leave Balances
                </h4>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                  {selected.leaveBalances.map((bal) => (
                    <div key={bal.leaveType} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-center shadow-xs">
                      <p className="text-xs uppercase tracking-wide text-slate-500 font-bold">{bal.leaveType}</p>
                      <p className="mt-2 text-2xl font-bold text-slate-900">{bal.remainingDays}d</p>
                      <p className="mt-1 text-[11px] text-slate-400">of {bal.allocatedDays}d limit</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end border-t pt-4">
              <Button type="button" variant="outline" onClick={closeModal}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* DELETE MODAL */}
      <Dialog open={modal === "delete"} onClose={closeModal} title="Deactivate / Terminate Employee Account" size="sm">
        {selected && (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
              <p className="text-xs text-amber-800 font-semibold uppercase tracking-wider">Warning: Soft Delete Action</p>
              <p className="mt-2 text-sm text-amber-700 leading-relaxed">
                Are you sure you want to deactivate and mark <strong className="text-amber-950 font-bold">{selected.name}</strong> (User ID: {selected.employeeId}) as Terminated? 
                Their company records and historical logs will remain in the database for auditing and reports, but they will not be able to log in or appear in active directories.
              </p>
            </div>
            {error && <Alert variant="error">{error}</Alert>}
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={closeModal}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteConfirm} disabled={pending}>
                {pending ? "Deactivating..." : "Deactivate / Terminate"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
