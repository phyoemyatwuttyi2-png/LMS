"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Pencil } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import {
  createLeavePolicy,
  updateLeavePolicy,
  deleteLeavePolicy,
  getLeavePolicies,
} from "@/app/actions/superAdmin/leavePolicies";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Policy = {
  id: string;
  name: string;
  description: string | null;
  annualLeaveLimit: number;
  approvalWorkflow: string;
  carryForwardEnabled: boolean;
  maxCarryForwardDays: number;
  targetRoles?: string | null;
  isActive: boolean;
  annualByService?: {
    y1_3?: number;
    y4?: number;
    y5?: number;
    y6?: number;
    y7plus?: number;
  } | null;
  leaveTypes: {
    code: string;
    displayName: string;
    maxDaysPerYear: number;
  }[];
};

export function LeavePoliciesManager({ policies: initial }: { policies: Policy[] }) {
  const [policies, setPolicies] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Policy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function getTypeDays(policy: Policy | null, code: string) {
    return policy?.leaveTypes.find((t) => t.code === code)?.maxDaysPerYear ?? 0;
  }

  function PolicyForm({ policy }: { policy?: Policy | null }) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          if (policy) fd.set("id", policy.id);
          startTransition(async () => {
            try {
              const res = policy ? await updateLeavePolicy(fd) : await createLeavePolicy(fd);
              const updated = (res as any)?.updatedCount ?? 0;
              setShowForm(false);
              setEditing(null);
              setSuccess(`${policy ? "Updated" : "Created"} policy. Applied to ${updated} users.`);
              const refreshed = await getLeavePolicies();
              setPolicies(refreshed);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed");
            }
          });
        }}
        className="space-y-6"
      >
        <div className="max-w-2xl mx-auto p-6">
        <div>
          <Label>Policy Name</Label>
          <Input name="name" required defaultValue={policy?.name} className="w-full" />
        </div>

        <div>
          <Label>Description</Label>
          <Textarea name="description" defaultValue={policy?.description ?? ""} className="w-full" />
        </div>

        <div className="text-sm text-slate-600">
          <strong>Note:</strong> Annual leave is assigned based on each employee's service period (calculated from Join Date).
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Policy Target</Label>
            <Select name="targetRoles" defaultValue={policy?.targetRoles ?? "EMPLOYEE"}>
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
              <option value="HR_ADMIN">HR Admin</option>
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="ALL">ALL</option>
            </Select>
          </div>

          <div>
            <Label>Carry Forward</Label>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="carryForwardEnabled" defaultChecked={policy?.carryForwardEnabled} />
                Enable carry-forward
              </label>
              <Input name="maxCarryForwardDays" type="number" className="w-28" defaultValue={policy?.maxCarryForwardDays ?? 5} />
            </div>
          </div>
        </div>

        <div className="rounded-lg border p-4">
          <p className="mb-3 font-semibold">Leave Types (days per year)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Casual Leave</Label>
              <Input name="casualDays" type="number" defaultValue={getTypeDays(policy ?? null, "CASUAL") || 10} className="w-full" />
            </div>
            <div>
              <Label>Medical Leave</Label>
              <Input name="medicalDays" type="number" defaultValue={getTypeDays(policy ?? null, "MEDICAL") || 14} className="w-full" />
            </div>

            <div className="sm:col-span-2">
              <Label className="mb-2">Annual Leave (by Service Period)</Label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">1–3 yrs</div>
                  <Input name="annualY1to3" type="number" step="0.5" defaultValue={(policy as any)?.annualY1_3 ?? 0} className="w-full text-center" />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">4 yrs</div>
                  <Input name="annualY4" type="number" step="0.5" defaultValue={(policy as any)?.annualY4 ?? 0} className="w-full text-center" />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">5 yrs</div>
                  <Input name="annualY5" type="number" step="0.5" defaultValue={(policy as any)?.annualY5 ?? 0} className="w-full text-center" />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">6 yrs</div>
                  <Input name="annualY6" type="number" step="0.5" defaultValue={(policy as any)?.annualY6 ?? 0} className="w-full text-center" />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">7+ yrs</div>
                  <Input name="annualY7plus" type="number" step="0.5" defaultValue={(policy as any)?.annualY7plus ?? 0} className="w-full text-center" />
                </div>
              </div>
            </div>

            <div>
              <Label>Maternity Leave</Label>
              <Input name="maternityDays" type="number" defaultValue={getTypeDays(policy ?? null, "MATERNITY") || 90} className="w-full" />
            </div>
            <div>
              <Label>Examination Leave</Label>
              <Input name="examinationDays" type="number" defaultValue={getTypeDays(policy ?? null, "EXAMINATION") || 5} className="w-full" />
            </div>
            <div>
              <Label>Social & Bereavement Leave</Label>
              <Input name="socialBereavementDays" type="number" defaultValue={getTypeDays(policy ?? null, "SOCIAL_BEREAVEMENT") || 3} className="w-full" />
            </div>
            <div>
              <Label>Extended Medical Leave (Unpaid)</Label>
              <Input name="extendedMedicalDays" type="number" defaultValue={getTypeDays(policy ?? null, "UNPAID_MEDICAL") || 30} className="w-full" />
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-white/60 dark:bg-slate-900/60 py-3 flex justify-end gap-3 border-t">
          <Button type="button" variant="outline" onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</Button>
          <Button type="submit" disabled={pending}>{policy ? "Update Policy" : "Create Policy"}</Button>
        </div>
        </div>
      </form>
    );
  }

  const router = useRouter();

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}
      {success && <p className="text-sm text-green-600">{success}</p>}

      <div className="flex justify-end">
        <Button onClick={() => { router.push('/super-admin/leave-policies/new'); }}>
          <Plus className="mr-2 h-4 w-4" />
          Create Policy
        </Button>
      </div>

      <Dialog open={showForm || !!editing} onClose={() => { setShowForm(false); setEditing(null); }} title={editing ? "Edit Leave Policy" : "Create Leave Policy"}>
        <PolicyForm policy={editing ?? undefined} />
      </Dialog>

      <div className="grid gap-4">
        {policies.map((policy) => (
          <Card key={policy.id}>
            <CardContent className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{policy.name}</h3>
                    <Badge variant={policy.isActive ? "success" : "muted"}>
                      {policy.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{policy.description}</p>
                  <div className="mt-3">
                    <div className="mb-2 font-medium">Leave by Service Period</div>
                    <div className="grid grid-cols-6 gap-2 text-center rounded-md border bg-white/50 p-2">
                      <div className="text-sm font-medium text-left">Type</div>
                      <div className="text-xs text-slate-500">1–3 yrs</div>
                      <div className="text-xs text-slate-500">4 yrs</div>
                      <div className="text-xs text-slate-500">5 yrs</div>
                      <div className="text-xs text-slate-500">6 yrs</div>
                      <div className="text-xs text-slate-500">7+ yrs</div>

                      {/* Annual row: use explicit annualY fields (show only policy values, no defaults) */}
                      <div className="text-left">Annual Leave</div>
                      <div className="font-semibold">{(policy as any).annualY1_3 ?? ""}{(policy as any).annualY1_3 ? ' d' : ''}</div>
                      <div className="font-semibold">{(policy as any).annualY4 ?? ""}{(policy as any).annualY4 ? ' d' : ''}</div>
                      <div className="font-semibold">{(policy as any).annualY5 ?? ""}{(policy as any).annualY5 ? ' d' : ''}</div>
                      <div className="font-semibold">{(policy as any).annualY6 ?? ""}{(policy as any).annualY6 ? ' d' : ''}</div>
                      <div className="font-semibold">{(policy as any).annualY7plus ?? ""}{(policy as any).annualY7plus ? ' d' : ''}</div>

                      {/* Other leave types: display only types present in policy.leaveTypes */}
                      {policy.leaveTypes
                        .filter((t) => t.code !== 'ANNUAL')
                        .map((t) => (
                          <>
                            <div className="text-left" key={`${policy.id}-${t.code}-label`}>{t.displayName}</div>
                            <div key={`${policy.id}-${t.code}-v1`}>{t.maxDaysPerYear ?? ''}{t.maxDaysPerYear ? ' d' : ''}</div>
                            <div key={`${policy.id}-${t.code}-v2`}>{t.maxDaysPerYear ?? ''}{t.maxDaysPerYear ? ' d' : ''}</div>
                            <div key={`${policy.id}-${t.code}-v3`}>{t.maxDaysPerYear ?? ''}{t.maxDaysPerYear ? ' d' : ''}</div>
                            <div key={`${policy.id}-${t.code}-v4`}>{t.maxDaysPerYear ?? ''}{t.maxDaysPerYear ? ' d' : ''}</div>
                            <div key={`${policy.id}-${t.code}-v5`}>{t.maxDaysPerYear ?? ''}{t.maxDaysPerYear ? ' d' : ''}</div>
                          </>
                        ))}
                    </div>
                    {policy.carryForwardEnabled && (
                      <div className="mt-2 text-xs text-slate-600">Carry forward up to <strong>{policy.maxCarryForwardDays}</strong> days</div>
                    )}
                  </div>
                  {policy.targetRoles ? (
                    <p className="mt-2 text-sm text-slate-500">
                      Applies to: <strong>{policy.targetRoles}</strong>
                    </p>
                  ) : null}
                  {/* Badge list removed per design: do not show default summary boxes */}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => { router.push(`/super-admin/leave-policies/${policy.id}/edit`); }}>
                    <Pencil className="mr-1 h-4 w-4" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (confirm("Delete this policy?")) {
                        startTransition(async () => {
                          try {
                            await deleteLeavePolicy(policy.id);
                            const refreshed = await getLeavePolicies();
                            setPolicies(refreshed);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Failed to delete");
                          }
                        });
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
