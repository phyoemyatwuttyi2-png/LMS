"use client";

import React, { useState, useTransition, useRef, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { submitLeaveClient } from "@/lib/api/leaveClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";
import { History, X, FileText, ImageIcon, UploadCloud, AlertCircle } from "lucide-react";
import { normalizeEmploymentType } from "@/lib/leaveEntitlements";
import { parseDateInput, toDateOnlyString } from "@/lib/utils";
import { getLeaveRequestDateValidationError } from "@/lib/leaveValidation";
import { buildLeaveSubmitEmailText } from "@/lib/leaveEmailHelpers";

const ALLOWED_LEAVE_TYPES = [
  { code: "ANNUAL", displayName: "Annual" },
  { code: "CASUAL", displayName: "Casual" },
  { code: "EMERGENCY", displayName: "Emergency/Casual" },
  { code: "MEDICAL", displayName: "Medical" },
  { code: "UNPAID", displayName: "Unpaid" },
  { code: "REPLACEMENT", displayName: "Replacement" },
  { code: "MARRIAGE", displayName: "Marriage" },
  { code: "EXAMINATION", displayName: "Examination" },
  { code: "MATERNITY", displayName: "Maternity" },
  { code: "SOCIAL_BEREAVEMENT", displayName: "Social & Bereavement" },
];

export default function UniversalLeaveForm({ endpoint = "/api/leave/submit", successHref, onOpenResign, excludedLeaveTypes = [] }: { endpoint?: string; successHref?: string; onOpenResign?: () => void; excludedLeaveTypes?: string[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedLeaveType, setSelectedLeaveType] = useState<string>("CASUAL");
  const [availableTypes, setAvailableTypes] = useState<{ code: string; displayName: string }[]>([]);
  const [employmentType, setEmploymentType] = useState<string | null>(null);
  const restrictedEmploymentType = normalizeEmploymentType(employmentType).toLowerCase();
  const restrictedEmployee = restrictedEmploymentType === "probation" || restrictedEmploymentType === "intern";
  const [totalDays, setTotalDays] = useState<number>(1);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [contactNumber, setContactNumber] = useState<string>("");
  const [durationMode, setDurationMode] = useState<"FULL"|"HALF"|"MULTI">("FULL");
  const [durationValue, setDurationValue] = useState<number>(1);
  const [timeOfDay, setTimeOfDay] = useState<"AM"|"PM"|"">("");
  const [holidays, setHolidays] = useState<{ date: string; name: string }[]>([]);
  const [restrictedDates, setRestrictedDates] = useState<{ id?: string; date: string; name: string; description?: string; managerRole?: string | null }[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [holidayError, setHolidayError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [recipientLoadError, setRecipientLoadError] = useState<string | null>(null);
  const [submitEmailInfo, setSubmitEmailInfo] = useState<{
    recipients: { id: string; email: string; name: string | null; role: string | null }[];
    label: string;
    submitterName: string;
    role: string;
  } | null>(null);
  const [pendingRequestData, setPendingRequestData] = useState<FormData | null>(null);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isResultModalOpen, setIsResultModalOpen] = useState(false);
  const [resultSuccess, setResultSuccess] = useState<boolean | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [postSubmitRedirect, setPostSubmitRedirect] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  function parseDate(value: string | null | undefined) {
    return parseDateInput(value);
  }

  function isWeekendDate(date: Date) {
    return date.getDay() === 0 || date.getDay() === 6;
  }

  function isHolidayDate(date: Date) {
    const value = toDateOnlyString(date);
    return value ? holidays.some((holiday) => holiday.date === value) : false;
  }

  function isRestrictedDate(date: Date) {
    const value = toDateOnlyString(date);
    if (!value) return false;
    return restrictedDates.some((r) => r.date === value && r.managerRole !== "MANAGER");
  }

  function getBlockedDateReason(date: Date) {
    if (isWeekendDate(date)) return "Weekend dates are not eligible for leave requests.";
    if (isHolidayDate(date)) return "This date is a public holiday and cannot be requested.";
    if (isRestrictedDate(date)) return "This date is marked as an important team event. Leave requests on this day may be rejected by the Manager.";
    return null;
  }

  function validateRange(startDate: Date, endDate: Date) {
    const dateRuleError = getLeaveRequestDateValidationError({
      startDate,
      endDate,
      referenceDate: new Date(),
    });
    if (dateRuleError) {
      return dateRuleError;
    }

    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      const reason = getBlockedDateReason(cursor);
      if (reason) return reason;
      cursor.setDate(cursor.getDate() + 1);
    }
    return null;
  }

  const submitPendingLeaveRequest = async () => {
    if (!pendingRequestData) return;

    setErrorMsg(null);
    setIsSubmitting(true);
    setSubmitSuccess(false);
    setUploadProgress(0);
    setIsEmailModalOpen(false);

    const fd = pendingRequestData;
    if (emailSubject.trim()) fd.set("emailSubject", emailSubject.trim());
    if (emailBody.trim()) fd.set("emailBody", emailBody.trim());

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await submitLeaveClient(fd, {
        onProgress: (p) => setUploadProgress(p),
        signal: controller.signal,
        endpoint,
      });

      // Show success dialog and let user acknowledge before redirect
      setResultSuccess(true);
      setResultMessage("Your leave request was submitted successfully.");
      // determine where to redirect after acknowledgement
      if (successHref) setPostSubmitRedirect(successHref);
      else if (endpoint === "/api/leave/submit") setPostSubmitRedirect("/staff/leave/history");
      else setPostSubmitRedirect(null);
      setIsResultModalOpen(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed";
      if (msg.includes("Unauthorized")) return router.push("/login");
      // Show error dialog with message
      setResultSuccess(false);
      setResultMessage(msg);
      setIsResultModalOpen(true);
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
      abortRef.current = null;
      setPendingRequestData(null);
    }
  };

  const calculateRequestedDays = (startStr: string, endStr: string) => {
    const start = parseDate(startStr);
    const end = parseDate(endStr);
    if (!start || !end) return "";
    const diff = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return "";
    return String(diff + 1);
  };

  const getReturnDate = (dateStr: string) => {
    const date = parseDate(dateStr);
    if (!date) return "";
    date.setDate(date.getDate() + 1);
    return toDateOnlyString(date) ?? "";
  };

  const handleSubmit = async (formData: FormData) => {
    setErrorMsg(null);
    try {
      if (!submitEmailInfo || submitEmailInfo.recipients.length === 0) {
        setErrorMsg("Unable to determine email recipients. Please try again later.");
        return;
      }

      const fd = new FormData();
      formData.forEach((v, k) => fd.append(k, v as any));

      if (restrictedEmployee) {
        fd.set("leaveType", "UNPAID_MEDICAL");
        setSelectedLeaveType("UNPAID_MEDICAL");
      }

      const startDateStr = fd.get("startDate") as string;
      const endDateStr = fd.get("endDate") as string;
      const start = new Date(startDateStr);
      const end = new Date(endDateStr);

      const validityMessage = validateRange(start, end);
      if (validityMessage) {
        setHolidayError(validityMessage);
        return;
      }

      setHolidayError(null);

      const isHalfDay = totalDays === 0.5;
      fd.set("isHalfDay", isHalfDay ? "true" : "false");
      if (isHalfDay) fd.set("startHalf", "AM");

      const MAX_FILE_SIZE = 5 * 1024 * 1024;
      const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
      if (selectedLeaveType === "MEDICAL") {
        if (!attachments || attachments.length === 0) {
          setErrorMsg("Medical leave requests require at least one certificate file.");
          return;
        }
        for (const f of attachments) {
          if (!ALLOWED_TYPES.includes(f.type)) {
            setErrorMsg("One or more files have invalid type. Allowed: PDF, PNG, JPG/JPEG.");
            return;
          }
          if (f.size > MAX_FILE_SIZE) {
            setErrorMsg("One or more files exceed the 5MB size limit.");
            return;
          }
        }
        attachments.forEach((f) => fd.append("medicalDocuments[]", f));
      }

      setErrorMsg(null);
      setPendingRequestData(fd);

      const computedDays = Number(totalDays);
      const reviewLink = `${window.location.origin}${submitEmailInfo.role === "HR_ADMIN" ? "/hr-admin/leave-requests" : submitEmailInfo.role === "HR_HOD" || submitEmailInfo.role === "MANAGER" ? "/super-admin/manager/leave-approvals" : "/manager/approvals"}`;
      const defaultSubject = `Leave request from ${submitEmailInfo.submitterName}`;
      const defaultBody = buildLeaveSubmitEmailText({
        submitterName: submitEmailInfo.submitterName,
        submitterRole: submitEmailInfo.role,
        leaveType: selectedLeaveType,
        totalDays: computedDays,
        startDate: start,
        endDate: end,
        reason: (fd.get("reason") as string) || "",
        reviewLink,
      });

      setEmailSubject(defaultSubject);
      setEmailBody(defaultBody);
      setIsEmailModalOpen(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed";
      if (msg.includes("Unauthorized")) return router.push("/login");
      setErrorMsg(msg);
    }
  };

  function FileIcon({ type }: { type: string }) {
    if (type === "application/pdf") return <FileText className="h-4 w-4 text-red-500 shrink-0" />;
    return <ImageIcon className="h-4 w-4 text-blue-500 shrink-0" />;
  }

  function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  const validateAndAddFiles = (incoming: FileList | File[]) => {
    const errors: string[] = [];
    const valid: File[] = [];
    const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
    const MAX_FILE_SIZE = 5 * 1024 * 1024;
    Array.from(incoming).forEach((f) => {
      if (!ALLOWED_TYPES.includes(f.type)) {
        errors.push(`"${f.name}" — invalid type. Allowed: PDF, PNG, JPG/JPEG`);
        return;
      }
      if (f.size > MAX_FILE_SIZE) {
        errors.push(`"${f.name}" — too large (max 5 MB).`);
        return;
      }
      const isDup = attachments.some((a) => a.name === f.name && a.size === f.size);
      if (isDup) { errors.push(`"${f.name}" — already added.`); return; }
      valid.push(f);
    });
    setFileErrors(errors);
    if (valid.length) setAttachments((p) => [...p, ...valid]);
  };

  const removeFile = (idx: number) => setAttachments((p) => p.filter((_, i) => i !== idx));

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); if (e.dataTransfer.files.length) validateAndAddFiles(e.dataTransfer.files); };

  useEffect(() => {
    let mounted = true;

    const loadLeaveTypes = async () => {
      try {
        const response = await fetch("/api/leave/available-types");
        const payload = await response.json();
        if (!mounted) return;

        let types: any[] = [];
        let empType: string | null = null;
        if (Array.isArray(payload)) {
          types = payload;
        } else {
          types = Array.isArray(payload?.types) ? payload.types : [];
          empType = payload?.employmentType ?? null;
        }

        setEmploymentType(empType);

        const excluded = excludedLeaveTypes.map((type) => type?.toString().trim().toUpperCase()).filter(Boolean);
        const sanctionedTypes = types
          .filter((type: any) =>
            type?.code &&
            ALLOWED_LEAVE_TYPES.some((allowed) => allowed.code === type.code) &&
            !excluded.includes(type.code)
          )
          .map((type: any) => {
            const matched = ALLOWED_LEAVE_TYPES.find((allowed) => allowed.code === type.code);
            return matched ? { code: type.code, displayName: matched.displayName } : null;
          })
          .filter(Boolean) as { code: string; displayName: string }[];

        const empNorm = normalizeEmploymentType(empType).toLowerCase();
        const restricted = empNorm === "probation" || empNorm === "intern";

        if (restricted) {
          setAvailableTypes([{ code: "UNPAID", displayName: "Unpaid" }]);
          setSelectedLeaveType("UNPAID_MEDICAL");
        } else {
          const availableLeaveTypes = ALLOWED_LEAVE_TYPES.filter((allowed) => !excluded.includes(allowed.code));
          const sortedTypes = availableLeaveTypes.filter((allowed) => sanctionedTypes.some((type) => type.code === allowed.code));
          if (sortedTypes.length > 0) {
            setAvailableTypes(sortedTypes);
            const defaultCode = sortedTypes.some((type) => type.code === selectedLeaveType) ? selectedLeaveType : sortedTypes[0].code;
            setSelectedLeaveType(defaultCode);
          } else {
            setAvailableTypes(availableLeaveTypes);
            setSelectedLeaveType("CASUAL");
          }
        }
      } catch {
        if (mounted) {
          setAvailableTypes(ALLOWED_LEAVE_TYPES);
          setSelectedLeaveType("CASUAL");
        }
      }
    };

    const loadHolidays = async () => {
      try {
        const res = await fetch("/api/holidays");
        const data = await res.json();
        if (!mounted || !Array.isArray(data)) return;
        setHolidays(data);
      } catch {
        if (mounted) setHolidays([]);
      }
    };

    const loadRestricted = async () => {
      try {
        const res = await fetch("/api/restricted-dates");
        const data = await res.json();
        if (!mounted || !Array.isArray(data)) return;
        setRestrictedDates(data);
      } catch {
        if (mounted) setRestrictedDates([]);
      }
    };

    const loadRecipientInfo = async () => {
      try {
        const res = await fetch("/api/leave/submit/recipients");
        const payload = await res.json();
        if (!mounted) return;
        if (!res.ok) {
          setRecipientLoadError(payload?.error || payload?.message || "Unable to load email recipient details.");
          return;
        }
        setSubmitEmailInfo({
          recipients: Array.isArray(payload?.recipients) ? payload.recipients : [],
          label: payload?.label || "Recipient",
          submitterName: payload?.submitterName || "",
          role: payload?.role || "",
        });
        setRecipientLoadError(null);
      } catch {
        if (mounted) setRecipientLoadError("Unable to load email recipient details.");
      }
    };

    loadLeaveTypes();
    loadHolidays();
    loadRestricted();
    loadRecipientInfo();

    return () => { mounted = false; };
  }, [endpoint]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <div className="surface-card overflow-hidden rounded-[2rem] border border-border/70 bg-card shadow-sm">
        <div className="bg-secondary/70 px-6 py-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Leave request</p>
              <h1 className="text-3xl font-semibold text-foreground">Apply for leave</h1>
            </div>
            <Link
              href="/staff/leave/history"
              className="inline-flex items-center gap-2 rounded-2xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
            >
              <History className="h-4 w-4" />
              Recent Leave Activities
            </Link>
          </div>
        </div>

        <div className="space-y-6 px-6 py-8">
          {submitSuccess ? (
            <div className="rounded-3xl border border-success/30 bg-success/10 p-8 text-center">
              <p className="text-4xl font-bold text-success">✓</p>
              <h2 className="mt-4 text-2xl font-semibold text-foreground">Leave request submitted</h2>
              <p className="mt-3 text-muted-foreground">
                Your request has been sent successfully. You can view the status on your dashboard.
              </p>
              <Link
                href={successHref ?? "/staff/leave/history"}
                className="mt-6 inline-flex items-center gap-2 rounded-xl border border-primary bg-primary/10 px-4 py-2 text-sm font-medium text-primary transition hover:bg-primary/20"
              >
                <History className="h-4 w-4" />
                {successHref ? "View HR leave page" : "View recent leave activities"}
              </Link>
            </div>
          ) : (
            <>
              <form
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  handleSubmit(new FormData(event.currentTarget));
                }}
                className="space-y-6"
              >
                {errorMsg && <Alert variant="error" title="Submission error">{errorMsg}</Alert>}
                {recipientLoadError && <Alert variant="error" title="Notification issue">{recipientLoadError}</Alert>}

                <div className="rounded-3xl border border-border/70 bg-background p-6">
                  <div className="mb-6 space-y-2">
                    <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Employee Information</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="employeeName" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Name</Label>
                      <Input id="employeeName" name="employeeName" placeholder="Name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="employeePosition" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Position</Label>
                      <Input id="employeePosition" name="employeePosition" placeholder="Position" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="employeeId" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">ID No</Label>
                      <Input id="employeeId" name="employeeId" placeholder="ID No" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="todayDate" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Application date</Label>
                      <Input id="todayDate" name="todayDate" type="date" value={todayStr} readOnly className="bg-slate-50" />
                    </div>
                    <div className="sm:col-span-2 space-y-2">
                      <Label htmlFor="department" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Department</Label>
                      <Input id="department" name="department" placeholder="Department" />
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-border/70 bg-background p-6">
                  <div className="grid gap-4 sm:grid-cols-6 sm:items-end">
                    <div className="sm:col-span-2 space-y-2">
                      <Label htmlFor="totalDays" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">I would like</Label>
                      <Input
                        id="totalDays"
                        name="totalDays"
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={totalDays}
                        onChange={(e) => setTotalDays(Number(e.target.value))}
                        className="max-w-[8rem]"
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-2">
                      <Label htmlFor="startDate" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Starting on</Label>
                      <Input
                        id="startDate"
                        name="startDate"
                        type="date"
                        required
                        value={startDate}
                        onChange={(event) => {
                          setStartDate(event.currentTarget.value);
                          if (holidayError) setHolidayError(null);
                        }}
                        onBlur={(event) => {
                          const date = parseDate(event.currentTarget.value);
                          if (!date) return;
                          const reason = getBlockedDateReason(date);
                          setHolidayError(reason);
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-2">
                      <Label htmlFor="endDate" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Ending on</Label>
                      <Input
                        id="endDate"
                        name="endDate"
                        type="date"
                        required
                        value={endDate}
                        onChange={(event) => {
                          setEndDate(event.currentTarget.value);
                          if (holidayError) setHolidayError(null);
                        }}
                        onBlur={(event) => {
                          const date = parseDate(event.currentTarget.value);
                          if (!date) return;
                          const reason = getBlockedDateReason(date);
                          setHolidayError(reason);
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Return to work</Label>
                      <Input readOnly value={getReturnDate(endDate)} placeholder="Return date" />
                    </div>
                    <div className="sm:col-span-2 space-y-2">
                      <Label htmlFor="contactNumber" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Telephone No</Label>
                      <Input
                        id="contactNumber"
                        name="contactNumber"
                        value={contactNumber}
                        onChange={(event) => setContactNumber(event.currentTarget.value)}
                        placeholder="Telephone No"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-border/70 bg-background p-5">
                  <Label htmlFor="leaveType" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Leave type</Label>
                  <Select
                    id="leaveType"
                    name="leaveType"
                    required
                    value={selectedLeaveType}
                    onChange={(e) => setSelectedLeaveType(e.target.value)}
                  >
                      {(restrictedEmployee ? [{ code: "UNPAID_MEDICAL", displayName: "Unpaid" }] : availableTypes.length > 0 ? availableTypes : ALLOWED_LEAVE_TYPES).map((type) => (
                        <option key={type.code} value={type.code}>{type.displayName}</option>
                      ))}
                  </Select>
                </div>

                <div className="rounded-3xl border border-border/70 bg-background p-5">
                  <Label htmlFor="reason" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Reason for absent</Label>
                  <Textarea id="reason" name="reason" required rows={3} placeholder="Reason for absent" />
                </div>

                <div className="rounded-3xl border border-border/70 bg-background p-5">
                  <Label htmlFor="comments" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Comments</Label>
                  <Textarea id="comments" name="comments" rows={3} placeholder="Comments" />
                </div>

                {selectedLeaveType === "MEDICAL" && (
                  <div className="space-y-3 rounded-3xl border border-border/70 bg-background p-5">
                    <div className="flex items-center justify-between"><span className="font-medium text-red-600">Medical Certificate <span className="text-xs font-normal">(required)</span></span><span className="text-xs text-slate-500">PDF, PNG, JPG/JPEG — max 5 MB each</span></div>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInputRef.current?.click()}
                      onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={[
                        "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 cursor-pointer transition-colors select-none",
                        isDragging ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/50",
                      ].join(" ")}
                    >
                      <UploadCloud className={`h-8 w-8 transition-colors ${isDragging ? "text-indigo-600" : "text-slate-400"}`} />
                      <p className="text-sm font-medium text-slate-700">
                        Drag & drop files here, or <span className="text-indigo-600 underline underline-offset-2">browse</span>
                      </p>
                      <p className="text-xs text-slate-500">You can add multiple files</p>
                      <input
                        ref={fileInputRef}
                        name="medicalDocuments[]"
                        type="file"
                        multiple
                        accept=".pdf,image/png,image/jpeg"
                        className="hidden"
                        onChange={(e) => e.target.files && validateAndAddFiles(e.target.files)}
                      />
                    </div>
                    {fileErrors.length > 0 && (
                      <ul className="space-y-1">
                        {fileErrors.map((err, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-xs text-red-600">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {err}
                          </li>
                        ))}
                      </ul>
                    )}
                    {attachments.length > 0 && (
                      <ul className="space-y-2">
                        {attachments.map((file, idx) => (
                          <li key={idx} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
                            <FileIcon type={file.type} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-slate-800">{file.name}</p>
                              <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFile(idx)}
                              className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                              aria-label={`Remove ${file.name}`}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {uploadProgress !== null && (
                  <div className="w-full space-y-2">
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div style={{ width: `${uploadProgress}%` }} className="h-2 bg-primary" />
                    </div>
                    <p className="text-sm text-muted-foreground">Uploading: {uploadProgress}%</p>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button type="submit" className="flex-1">
                    {isPending || isSubmitting ? "Submitting..." : "Submit request"}
                  </Button>
                  {onOpenResign && (
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 sm:w-auto"
                      disabled={isPending || isSubmitting}
                      onClick={() => onOpenResign()}
                    >
                      Resign
                    </Button>
                  )}
                </div>
                {holidayError && (
                  <div className="mt-4">
                    <Alert variant="warning" title="Leave warning">
                      {holidayError}
                    </Alert>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      </div>

      <Dialog
        open={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        title="Confirm email notification"
        description={
          submitEmailInfo
            ? `This message will be sent to the ${submitEmailInfo.label.toLowerCase()} for review.`
            : "Review the email notification before submitting your leave request."
        }
      >
        <div className="space-y-4">
          {submitEmailInfo?.recipients.length ? (
            <div className="rounded-3xl border border-border bg-background p-4">
              <p className="text-sm font-medium text-foreground">Recipients</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {submitEmailInfo.recipients.map((recipient) => (
                  <li key={recipient.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <p className="font-medium text-foreground">{recipient.name || recipient.email}</p>
                    <p className="text-xs text-slate-500">{recipient.email}</p>
                    {recipient.role && <p className="text-xs text-slate-500">Role: {recipient.role}</p>}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No email recipients are currently available. The request will still be submitted without notification.</p>
          )}

          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="emailSubject" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Email subject</Label>
              <Input
                id="emailSubject"
                name="emailSubject"
                value={emailSubject}
                onChange={(event) => setEmailSubject(event.currentTarget.value)}
                className="bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="emailBody" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Email body</Label>
              <Textarea
                id="emailBody"
                name="emailBody"
                rows={8}
                value={emailBody}
                onChange={(event) => setEmailBody(event.currentTarget.value)}
                className="bg-background"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="sm:w-auto" onClick={() => setIsEmailModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" className="sm:w-auto" onClick={submitPendingLeaveRequest} disabled={isSubmitting}>
              {isSubmitting ? "Sending..." : "Confirm Submit"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={isResultModalOpen}
        onClose={() => setIsResultModalOpen(false)}
        title={resultSuccess ? "Successfully Submitted" : "Submission Failed"}
        description={resultSuccess ? "Your leave request has been submitted." : "There was an error submitting your leave request."}
      >
        <div className="space-y-4">
          <div className={resultSuccess ? "rounded-3xl border border-emerald-200 bg-emerald-50 p-4" : "rounded-3xl border border-rose-200 bg-rose-50 p-4"}>
            <p className="text-sm text-foreground">{resultMessage}</p>
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setIsResultModalOpen(false)}>Close</Button>
            <Button
              type="button"
              onClick={() => {
                setIsResultModalOpen(false);
                if (resultSuccess && postSubmitRedirect) router.push(postSubmitRedirect);
              }}
            >
              {resultSuccess ? "OK" : "Dismiss"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

