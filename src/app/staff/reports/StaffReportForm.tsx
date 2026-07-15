"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { submitStaffReport } from "@/app/actions/staff/reportActions";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { AlertCircle, Check, History, Loader2, PlusCircle } from "lucide-react";

type CurrentUser = {
  name: string;
  employeeId: string;
  departmentName?: string | null;
  position?: string | null;
};

type StaffReportFormProps = {
  currentUser: CurrentUser;
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? (
        <span className="flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Submitting…
        </span>
      ) : (
        "Submit report"
      )}
    </Button>
  );
}

function SuccessPanel({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 rounded-2xl bg-green-50 border border-green-100 px-8 py-14 text-center">
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-200 opacity-60" />
        <Check className="relative h-8 w-8 text-green-600 stroke-[2.5]" />
      </span>

      <div className="space-y-1.5">
        <h2 className="text-xl font-bold text-foreground">Successfully Reported!</h2>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto leading-relaxed">
          Your report has been sent successfully. You can view the status in your report history.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mt-2">
        <Link
          href="/staff/reports/history"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
        >
          <History className="h-4 w-4" />
          View Report History
        </Link>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          <PlusCircle className="h-4 w-4" />
          Submit another report
        </button>
      </div>
    </div>
  );
}

const initialState = { success: false, error: undefined as string | undefined };

export default function StaffReportForm({ currentUser }: StaffReportFormProps) {
  const [state, formAction] = useFormState(submitStaffReport, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<"success" | "error" | null>(null);
  const [dialogMessage, setDialogMessage] = useState<string>("");
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState<string | null>(null);
  const [reportType, setReportType] = useState("DAILY");
  const [reportDate, setReportDate] = useState("");

  useEffect(() => {
    if (state.success) {
      setDialogType("success");
      setDialogMessage("Success! Your report has been submitted successfully to your Department Manager.");
      setDialogOpen(true);
      setFormError(undefined);
      formRef.current?.reset();
      setReportType("DAILY");
      setReportDate("");
    }
  }, [state.success]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const t = params.get("taskId");
      const tt = params.get("taskTitle");
      if (t) setTaskId(t);
      if (tt) setTaskTitle(tt);
    } catch (e) {
      // ignore invalid URL search
    }
  }, []);

  const closeDialog = () => {
    setDialogOpen(false);
  };

  const handleReset = () => {
    setDialogOpen(false);
    setDialogType(null);
    setDialogMessage("");
    setFormError(undefined);
    setTaskId(null);
    setTaskTitle(null);
    setReportType("DAILY");
    setReportDate("");
    formRef.current?.reset();
  };

  useEffect(() => {
    if (state.error) {
      setDialogType("error");
      setDialogMessage(state.error || "Error! Failed to submit the report. Please try again or contact support.");
      setDialogOpen(true);
      setFormError(state.error);
    }
  }, [state.error]);

  const reportingPeriodLabel = useMemo(() => {
    return reportDate ? `${reportType} report • ${reportDate}` : `${reportType} report`;
  }, [reportType, reportDate]);


  return (
    <form
      ref={formRef}
      action={formAction}
      encType="multipart/form-data"
      noValidate
      className="space-y-6"
    >
      {(formError || state.error) && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {formError || state.error}
        </div>
      )}

      <div className="rounded-3xl border border-border bg-muted/40 p-6">
        <div className="space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold uppercase tracking-[0.35em] text-muted-foreground">Report information</p>
            <h2 className="text-2xl font-semibold text-foreground">Submit a new staff report</h2>
            <p className="text-sm leading-6 text-slate-600">
              Provide a concise summary of your work, attach supporting documents, and send it through the internal workflow.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="employeeId" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Employee ID
              </Label>
              <Input id="employeeId" name="employeeId" value={currentUser.employeeId} readOnly />
            </div>
            <div>
              <Label htmlFor="employeeName" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Employee Name
              </Label>
              <Input id="employeeName" name="employeeName" value={currentUser.name} readOnly />
            </div>
            <div>
              <Label htmlFor="departmentName" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Department
              </Label>
              <Input id="departmentName" name="departmentName" value={currentUser.departmentName ?? "—"} readOnly />
            </div>
          </div>
        </div>
      </div>

      {taskId && (
        <>
          <Input type="hidden" name="taskId" value={taskId} />
        </>
      )}

      <div className="rounded-3xl border border-border bg-background/80 p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="title" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
              Report title
            </Label>
            <Input id="title" name="title" placeholder="Enter report title" defaultValue={taskTitle ?? undefined} required />
          </div>
          <div>
            <Label htmlFor="reportType" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
              Report type
            </Label>
            <Select
              id="reportType"
              name="reportType"
              value={reportType}
              onChange={(event) => setReportType(event.target.value)}
            >
              <option value="DAILY">Daily report</option>
              <option value="WEEKLY">Weekly report</option>
              <option value="MONTHLY">Monthly report</option>
            </Select>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="reportingPeriodStart" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
              Report date
            </Label>
            <Input
              id="reportingPeriodStart"
              name="reportingPeriodStart"
              type="date"
              value={reportDate}
              onChange={(event) => setReportDate(event.target.value)}
              required
            />
          </div>
          <div className="flex flex-col justify-end rounded-2xl border border-dashed border-border p-4 bg-muted/50">
            <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Summary preview</p>
            <p className="mt-2 text-sm text-slate-600">{reportingPeriodLabel}</p>
          </div>
        </div>
      </div>

      <Input type="hidden" name="reportingPeriodLabel" value={reportingPeriodLabel} />

      <div className="rounded-3xl border border-border bg-background/80 p-6">
        <div className="space-y-4">
          <div>
            <Label htmlFor="workSummary" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
              Summary
            </Label>
            <Textarea
              id="workSummary"
              name="workSummary"
              placeholder="Write report summary"
              rows={6}
              required
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="progressPercentage" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Progress percentage
              </Label>
              <Input
                id="progressPercentage"
                name="progressPercentage"
                type="number"
                min={0}
                max={100}
                step={1}
                placeholder="0 - 100"
                className="mt-2"
              />
              <p className="mt-2 text-xs text-slate-500">Optional manual progress percentage for your reported task.</p>
            </div>
            <div>
              <Label htmlFor="progressDescription" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Progress details
              </Label>
              <Textarea
                id="progressDescription"
                name="progressDescription"
                placeholder="Describe the progress you made or any blockers encountered"
                rows={4}
                className="mt-2"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="reportFiles" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
              Attach file(s)
            </Label>
            <div className="mt-2 rounded-2xl border border-dashed border-border bg-muted/50 p-4">
              <Input
                id="reportFiles"
                name="reportFiles[]"
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                multiple
                required
                className="h-auto"
              />
              <p className="mt-2 text-xs text-slate-500">Upload one or more supporting documents.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">All fields marked required must be completed before submission.</p>
        </div>
        <SubmitButton />
      </div>

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        title={dialogType === "success" ? "Success!" : "Error!"}
        description={dialogType === "success" ? "Your report has been submitted successfully to your Department Manager." : "Failed to submit the report. Please try again or contact support."}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">{dialogMessage}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            {dialogType === "success" ? (
              <>
                <Link
                  href="/staff/reports/history"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary sm:w-auto"
                >
                  <History className="h-4 w-4" />
                  View Report History
                </Link>
                <Button type="button" variant="secondary" onClick={() => { closeDialog(); handleReset(); }} className="w-full sm:w-auto">
                  Submit another report
                </Button>
              </>
            ) : (
              <Button type="button" className="w-full sm:w-auto" onClick={closeDialog}>
                Close
              </Button>
            )}
          </div>
        </div>
      </Dialog>
    </form>
  );
}
