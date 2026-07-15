"use client";

import React, { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { updateLeavePolicy } from "@/app/actions/superAdmin/leavePolicies";

export default function EditLeavePolicyPage({ policy }: { policy: any }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function getTypeDays(code: string) {
    return policy?.leaveTypes?.find((t: any) => t.code === code)?.maxDaysPerYear ?? 0;
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-semibold mb-4">Edit Leave Policy</h2>
      {error && <p className="text-sm text-destructive mb-2">{error}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          fd.set("id", policy.id);
          startTransition(async () => {
            try {
              await updateLeavePolicy(fd);
              router.push('/super-admin/leave-policies');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Failed to update');
            }
          });
        }}
        className="space-y-6"
      >
        <div>
          <Label>Policy Name</Label>
          <Input name="name" required defaultValue={policy?.name} />
        </div>

        <div>
          <Label>Description</Label>
          <Textarea name="description" defaultValue={policy?.description ?? ""} />
        </div>

        <div className="text-sm text-slate-600">
          <strong>Note:</strong> Annual leave is assigned based on each employee's service period (calculated from Join Date).
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Policy Target</Label>
            <Select name="targetRoles" defaultValue={policy?.targetRoles ?? "ALL"}>
              <option value="ALL">ALL</option>
              <option value="HR">HR</option>
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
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
              <Input name="casualDays" type="number" defaultValue={getTypeDays('CASUAL')} />
            </div>
            <div>
              <Label>Medical Leave</Label>
              <Input name="medicalDays" type="number" defaultValue={getTypeDays('MEDICAL')} />
            </div>

            <div className="sm:col-span-2">
              <Label className="mb-2">Annual Leave (by Service Period)</Label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">1–3 yrs</div>
                  <Input name="annualY1to3" type="number" step="0.5" defaultValue={(policy as any)?.annualY1_3 ?? 0} />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">4 yrs</div>
                  <Input name="annualY4" type="number" step="0.5" defaultValue={(policy as any)?.annualY4 ?? 0} />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">5 yrs</div>
                  <Input name="annualY5" type="number" step="0.5" defaultValue={(policy as any)?.annualY5 ?? 0} />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">6 yrs</div>
                  <Input name="annualY6" type="number" step="0.5" defaultValue={(policy as any)?.annualY6 ?? 0} />
                </div>
                <div className="space-y-1 text-center">
                  <div className="text-xs text-slate-600">7+ yrs</div>
                  <Input name="annualY7plus" type="number" step="0.5" defaultValue={(policy as any)?.annualY7plus ?? 0} />
                </div>
              </div>
            </div>

            <div>
              <Label>Maternity Leave</Label>
              <Input name="maternityDays" type="number" defaultValue={getTypeDays('MATERNITY')} />
            </div>
            <div>
              <Label>Examination Leave</Label>
              <Input name="examinationDays" type="number" defaultValue={getTypeDays('EXAMINATION')} />
            </div>
            <div>
              <Label>Social & Bereavement Leave</Label>
              <Input name="socialBereavementDays" type="number" defaultValue={getTypeDays('SOCIAL_BEREAVEMENT')} />
            </div>
            <div>
              <Label>Extended Medical Leave (Unpaid)</Label>
              <Input name="extendedMedicalDays" type="number" defaultValue={getTypeDays('UNPAID_MEDICAL')} />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push('/super-admin/leave-policies')}>Cancel</Button>
          <Button type="submit" disabled={pending}>Update Policy</Button>
        </div>
      </form>
    </div>
  );
}
