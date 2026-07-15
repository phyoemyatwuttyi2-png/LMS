"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { submitManagerReportToHR } from "@/app/actions/manager/submitToHR";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

const reportTypes = [
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY", label: "Monthly" },
] as const;

type ReportType = (typeof reportTypes)[number]["value"];

type SubmitResult = {
  success: boolean;
  error?: string;
};

export default function ManagerSubmitToHRForm() {
  const [formState, formAction] = useFormState<any>(submitManagerReportToHR as any, {
    success: false,
    error: undefined,
  });
  const [reportType, setReportType] = useState<ReportType>("DAILY");
  const [reportDate, setReportDate] = useState("");
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { pending } = useFormStatus();

  const reportingPeriodLabel = useMemo(
    () => (reportDate ? `${reportType} report • ${reportDate}` : `${reportType} report`),
    [reportType, reportDate]
  );

  useEffect(() => {
    if (formState?.success) {
      setSuccessDialogOpen(true);
      formRef.current?.reset();
      setReportType("DAILY");
    }
  }, [formState?.success]);

  return (
    <form ref={formRef} action={formAction} encType="multipart/form-data" className="space-y-6">
      {formState?.error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {formState.error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="reportType" className="text-sm uppercase tracking-[0.35em] text-slate-500">
            Report type
          </Label>
          <Select
            id="reportType"
            name="reportType"
            value={reportType}
            onChange={(event) => setReportType(event.target.value as ReportType)}
            className="mt-2"
          >
            {reportTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="reportDate" className="text-sm uppercase tracking-[0.35em] text-slate-500">
            Report date
          </Label>
          <Input
            id="reportDate"
            name="reportingPeriodStart"
            type="date"
            value={reportDate}
            onChange={(event) => setReportDate(event.target.value)}
            required
            className="mt-2"
          />
        </div>

        <div>
          <Label htmlFor="title" className="text-sm uppercase tracking-[0.35em] text-slate-500">
            Report title
          </Label>
          <Input id="title" name="title" placeholder="Enter report title" required className="mt-2" />
        </div>
      </div>

      <div>
        <Label htmlFor="description" className="text-sm uppercase tracking-[0.35em] text-slate-500">
          Description
        </Label>
        <Textarea
          id="description"
          name="description"
          rows={5}
          placeholder="Summarize the report and key details"
          required
          className="mt-2"
        />
      </div>

      <div>
        <Label htmlFor="reportFiles" className="text-sm uppercase tracking-[0.35em] text-slate-500">
          Attach supporting documents
        </Label>
        <Input
          id="reportFiles"
          name="reportFiles[]"
          type="file"
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
          multiple
          className="mt-2 h-auto"
        />
        <p className="mt-2 text-xs text-slate-500">Optional. Add supporting files for your report.</p>
      </div>

      <input type="hidden" name="reportingPeriodLabel" value={reportingPeriodLabel} />

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Submitting…
          </span>
        ) : (
          "Submit"
        )}
      </Button>

      <Dialog
        open={successDialogOpen}
        onClose={() => setSuccessDialogOpen(false)}
        title="Success"
        description="Request submitted successfully."
        size="sm"
      >
        <div className="flex justify-end">
          <Button type="button" onClick={() => setSuccessDialogOpen(false)}>
            OK
          </Button>
        </div>
      </Dialog>

      {/* Global feedback handles error dialogs */}
    </form>
  );
}
