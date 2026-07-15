"use client";

import React, { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Check, Loader2, AlertCircle } from "lucide-react";

interface HrReportFormProps {
  actionPath: (formData: FormData) => Promise<any> | string;
  targetApproverLabel: string;
}

export function HrReportForm({ actionPath, targetApproverLabel }: HrReportFormProps) {
  const [state, formAction] = useFormState(actionPath as any, {
    success: false,
    error: undefined as string | undefined,
  });
  const { pending } = useFormStatus();
  const formRef = useRef<HTMLFormElement>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [reportType, setReportType] = useState("GENERAL");

  useEffect(() => {
    if (state.success) {
      setShowSuccess(true);
      formRef.current?.reset();
      setReportType("GENERAL");
    }
  }, [state.success]);

  const reportingPeriodLabel = reportType === "GENERAL" ? "General report" : `${reportType} report`;

  if (showSuccess) {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl border border-emerald-200 bg-emerald-50 p-8 shadow-sm shadow-slate-900/5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Check className="h-6 w-6" />
        </div>
        <div className="mt-5 text-center">
          <h2 className="text-2xl font-semibold text-slate-950">HR report submitted</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Your HR report has been submitted successfully and routed to {targetApproverLabel} for review.
          </p>
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={() => setShowSuccess(false)}>
            Submit another report
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/5">
      <form ref={formRef} action={formAction} encType="multipart/form-data" className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="reportType" className="text-sm uppercase tracking-[0.35em] text-slate-500">
              Report type
            </Label>
            <Select
              id="reportType"
              name="reportType"
              value={reportType}
              onChange={(event) => setReportType(event.target.value)}
              className="mt-2"
            >
              <option value="GENERAL">General</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="title" className="text-sm uppercase tracking-[0.35em] text-slate-500">
              Report title
            </Label>
            <Input id="title" name="title" placeholder="Enter report title" required className="mt-2" />
          </div>

          <div>
            <Label htmlFor="reportingPeriodStart" className="text-sm uppercase tracking-[0.35em] text-slate-500">
              Report date
            </Label>
            <Input id="reportingPeriodStart" name="reportingPeriodStart" type="date" className="mt-2" />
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

        {state.error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.error}</span>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button type="submit" className="w-full sm:w-auto" disabled={pending}>
            {pending ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting…
              </span>
            ) : (
              "Submit HR Report"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
