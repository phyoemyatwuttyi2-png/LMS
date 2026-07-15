"use client";

import { useState, useTransition } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Users,
  Search,
  Building2,
  Filter,
} from "lucide-react";
import {
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "@/app/actions/superAdmin/departments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";

type Department = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  status: string;
  head: { id: string; name: string; email: string } | null;
  _count: { staff: number };
  staff: { id: string; name: string; email: string; role: string; isActive: boolean }[];
};

type HeadCandidate = { id: string; name: string; email: string };

type ModalMode = "add" | "edit" | "delete" | "staff" | null;

export function DepartmentsManager({
  departments: initial,
  headCandidates,
}: {
  departments: Department[];
  headCandidates: HeadCandidate[];
}) {
  const [departments, setDepartments] = useState(initial);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modal, setModal] = useState<ModalMode>(null);
  const [selected, setSelected] = useState<Department | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = departments.filter((d) => {
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      d.name.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q) ||
      (d.head?.name.toLowerCase().includes(q) ?? false);
    const matchStatus = statusFilter === "ALL" || d.status === statusFilter;
    return matchSearch && matchStatus;
  });

  function closeModal() {
    setModal(null);
    setSelected(null);
    setError(null);
  }

  function openAdd() {
    setSelected(null);
    setError(null);
    setModal("add");
  }

  function openEdit(dept: Department) {
    setSelected(dept);
    setError(null);
    setModal("edit");
  }

  function openDelete(dept: Department) {
    setSelected(dept);
    setError(null);
    setModal("delete");
  }

  function openStaff(dept: Department) {
    setSelected(dept);
    setModal("staff");
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const created = await createDepartment(fd);
        if (created && created.id) {
          const normalized = { ...(created as any), staff: (created as any)._count?.staff ? [] : [] } as Department;
          setDepartments((prev) => [normalized, ...prev]);
          setSuccess("Department added successfully.");
          closeModal();
          return;
        }
        setSuccess("Department added successfully.");
        closeModal();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add department");
      }
    });
  }

  function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("id", selected.id);
    startTransition(async () => {
      try {
        const updated = await updateDepartment(fd);
        if (updated && updated.id) {
          const normalized = { ...(updated as any), staff: (updated as any)._count?.staff ? [] : [] } as Department;
          setDepartments((prev) => prev.map((d) => (d.id === updated.id ? normalized : d)));
          setSuccess("Department updated successfully.");
          closeModal();
          return;
        }
        setSuccess("Department updated successfully.");
        closeModal();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update department");
      }
    });
  }

  function handleDeleteConfirm() {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      try {
        await deleteDepartment(selected.id);
        setDepartments((prev) => prev.filter((d) => d.id !== selected.id));
        setSuccess(`"${selected.name}" has been deleted.`);
        closeModal();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to delete department");
      }
    });
  }

  const DepartmentForm = ({ isEdit }: { isEdit: boolean }) => (
    <form onSubmit={isEdit ? handleUpdate : handleCreate} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Department name *</Label>
          <Input name="name" required defaultValue={selected?.name} placeholder="e.g. Software Department" />
        </div>
        {!isEdit && (
          <div className="space-y-2">
            <Label>Department code *</Label>
            <Input name="code" required placeholder="e.g. SW" className="uppercase" />
          </div>
        )}
        {isEdit && (
          <div className="space-y-2">
            <Label>Code</Label>
            <Input value={selected?.code} disabled className="bg-muted" />
          </div>
        )}
      </div>
      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea
          name="description"
          rows={3}
          defaultValue={selected?.description ?? ""}
          placeholder="Brief description of this department..."
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Department head</Label>
          <Select name="headId" defaultValue={selected?.head?.id ?? ""}>
            <option value="">Unassigned</option>
            {headCandidates.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} — {h.email}
              </option>
            ))}
          </Select>
        </div>
        {isEdit && (
          <div className="space-y-2">
            <Label>Status</Label>
            <Select name="status" defaultValue={selected?.status ?? "ACTIVE"}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>
        )}
      </div>
      {error && modal !== "delete" && <Alert variant="error">{error}</Alert>}
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={closeModal}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : isEdit ? "Save changes" : "Add department"}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      {success && (
        <Alert variant="success" title="Success">
          {success}
        </Alert>
      )}

      <Card className="overflow-hidden border-0 shadow-md">
        <CardContent className="p-0">
          <div className="flex flex-col gap-4 border-b bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative max-w-sm flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name, code, or head..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10 pl-9"
                />
              </div>
              <div className="relative w-full sm:w-44">
                <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 pl-9"
                >
                  <option value="ALL">All statuses</option>
                  <option value="ACTIVE">Active only</option>
                  <option value="INACTIVE">Inactive only</option>
                </Select>
              </div>
            </div>
            <Button onClick={openAdd} className="h-10 shadow-sm">
              <Plus className="mr-2 h-4 w-4" />
              Add department
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Head</th>
                  <th>Staff</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center">
                      <Building2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
                      <p className="font-medium text-muted-foreground">No departments found</p>
                      <p className="mt-1 text-sm text-muted-foreground">Try adjusting filters or add a new department.</p>
                      <Button onClick={openAdd} className="mt-4" size="sm">
                        <Plus className="mr-2 h-4 w-4" />
                        Add department
                      </Button>
                    </td>
                  </tr>
                ) : (
                  filtered.map((dept) => (
                    <tr key={dept.id}>
                      <td>
                          <p className="font-medium text-card-foreground">{dept.name}</p>
                        {dept.description && (
                          <p className="mt-0.5 max-w-xs truncate text-xs text-muted-foreground">
                            {dept.description}
                          </p>
                        )}
                      </td>
                      <td>
                        <Badge variant="muted">{dept.code}</Badge>
                      </td>
                      <td className="text-muted-foreground">{dept.head?.name ?? "—"}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openStaff(dept)}
                          className="inline-flex items-center gap-1 text-sm font-medium text-secondary-foreground hover:underline"
                        >
                          <Users className="h-3.5 w-3.5" />
                          {dept._count.staff}
                        </button>
                      </td>
                      <td>
                        <Badge variant={dept.status === "ACTIVE" ? "success" : "muted"}>
                          {dept.status}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(dept)}
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                            <span className="ml-1 hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => openDelete(dept)}
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="ml-1 hidden sm:inline">Delete</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t bg-card px-4 py-2 text-xs text-muted-foreground">
            Showing {filtered.length} of {departments.length} departments
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={modal === "add"}
        onClose={closeModal}
        title="Add department"
        description="Create a new department and optionally assign a department head."
        size="lg"
      >
        <DepartmentForm isEdit={false} />
      </Dialog>

      <Dialog
        open={modal === "edit"}
        onClose={closeModal}
        title="Edit department"
        description={selected ? `Update details for ${selected.name}` : undefined}
        size="lg"
      >
        <DepartmentForm isEdit={true} />
      </Dialog>

      <Dialog
        open={modal === "delete"}
        onClose={closeModal}
        title="Delete department"
        description="This action cannot be undone. Departments with assigned staff cannot be deleted."
        size="sm"
      >
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete <strong className="text-foreground">{selected.name}</strong> (
              {selected.code})?
            </p>
            {error && <Alert variant="error">{error}</Alert>}
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={closeModal}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteConfirm} disabled={pending}>
                {pending ? "Deleting..." : "Delete department"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={modal === "staff"}
        onClose={closeModal}
        title="Department staff"
        description={selected ? `Members in ${selected.name}` : undefined}
        size="md"
      >
        {selected && (
          <div className="max-h-80 overflow-y-auto">
            {selected.staff.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No staff assigned to this department.</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {selected.staff.map((s) => (
                  <li key={s.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="font-medium">{s.name}</p>
                      <p className="text-xs text-muted-foreground">{s.email}</p>
                    </div>
                    <Badge variant={s.isActive ? "success" : "muted"}>{s.role}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
