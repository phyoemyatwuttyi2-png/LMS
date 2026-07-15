"use client";

import React, { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

export function ManagerReportForm({ actionPath, initialData }: { actionPath: (formData: FormData) => Promise<any> | string; initialData?: any }) {
  const [state, formAction] = useFormState<any>(actionPath as any, { success: false, error: undefined });
  const { pending } = useFormStatus();
  const formRef = useRef<HTMLFormElement>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [submitIntent, setSubmitIntent] = useState<"save" | "submit" | null>(null);

  useEffect(() => {
    if (state.success && submitIntent === "submit") {
      setShowSuccessDialog(true);
      formRef.current?.reset();
      setSubmitIntent(null);
    }
  }, [state.success, submitIntent]);

  return (
    <>
      <form ref={formRef} action={formAction} encType="multipart/form-data" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input id="title" name="title" placeholder="Report title" defaultValue={initialData?.title || ""} required />
          <Select id="reportType" name="reportType" defaultValue={initialData?.reportType || "DAILY"}>
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input id="reportingPeriodLabel" name="reportingPeriodLabel" placeholder="Reporting period label" defaultValue={initialData?.reportingPeriodLabel || ""} />
          <div className="flex gap-2">
            <Input id="reportingPeriodStart" name="reportingPeriodStart" type="date" defaultValue={initialData?.reportingPeriodStart || ""} />
            <Input id="reportingPeriodEnd" name="reportingPeriodEnd" type="date" defaultValue={initialData?.reportingPeriodEnd || ""} />
          </div>
        </div>

        <Input id="departmentName" name="departmentName" placeholder="Department" defaultValue={initialData?.departmentName || ""} />
        <Input id="teamName" name="teamName" placeholder="Team" defaultValue={initialData?.teamName || ""} />

        <Label>Work completed</Label>
        <Textarea id="workCompleted" name="workCompleted" defaultValue={initialData?.workCompleted || ""} rows={4} />

        <Label>Team performance summary</Label>
        <Textarea id="teamPerformanceSummary" name="teamPerformanceSummary" defaultValue={initialData?.teamPerformanceSummary || ""} rows={3} />

        <Label>Tasks accomplished</Label>
        <Textarea id="tasksAccomplished" name="tasksAccomplished" defaultValue={initialData?.tasksAccomplished || ""} rows={3} />

        <Label>Ongoing tasks</Label>
        <Textarea id="ongoingTasks" name="ongoingTasks" defaultValue={initialData?.ongoingTasks || ""} rows={3} />

        <Label>Challenges or issues faced</Label>
        <Textarea id="challenges" name="challenges" defaultValue={initialData?.challenges || ""} rows={3} />

        <Label>Solutions implemented</Label>
        <Textarea id="solutionsImplemented" name="solutionsImplemented" defaultValue={initialData?.solutionsImplemented || ""} rows={3} />

        <Label>Upcoming plans</Label>
        <Textarea id="upcomingPlans" name="upcomingPlans" defaultValue={initialData?.upcomingPlans || ""} rows={3} />

        <Label>Additional notes</Label>
        <Textarea id="additionalNotes" name="additionalNotes" defaultValue={initialData?.additionalNotes || ""} rows={3} />

        <div>
          <Label>Attach file(s)</Label>
          <Input id="reportFiles" name="reportFiles[]" type="file" accept=".pdf,.doc,.docx,.jpg,.png" multiple className="h-auto" />
        </div>

        {state.error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.error}</span>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <Button type="submit" name="action" value="save" disabled={pending} onClick={() => setSubmitIntent("save")}>
            Save Draft
          </Button>
          <Button type="submit" variant="success" name="action" value="submit" disabled={pending} onClick={() => setSubmitIntent("submit")}>
            {pending ? "Submitting…" : "Submit"}
          </Button>
        </div>
      </form>

      <Dialog
        open={showSuccessDialog}
        onClose={() => setShowSuccessDialog(false)}
        title="Success"
        description="Request submitted successfully."
        size="sm"
      >
        <div className="flex justify-end">
          <Button type="button" onClick={() => setShowSuccessDialog(false)}>
            OK
          </Button>
        </div>
      </Dialog>
    </>
  );
}

export default ManagerReportForm;
