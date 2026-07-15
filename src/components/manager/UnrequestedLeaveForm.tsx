"use client";

import React, { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { createUnrequestedLeave } from "@/app/actions/manager/unrequested";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";

type EmployeeOption = { id: string; name: string; employeeId?: string | null };

export default function UnrequestedLeaveForm({ employees }: { employees: EmployeeOption[] }) {
  const [formState, formAction] = useFormState<any>(createUnrequestedLeave as any, { success: false, error: undefined });
  const { pending } = useFormStatus();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dialogType, setDialogType] = useState<"success" | "error" | "validation" | null>(null);
  const [dialogMessage, setDialogMessage] = useState<string>("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (formState?.success) {
      setDialogType("success");
      setDialogMessage("Emergency leave submitted successfully.");
      setDialogOpen(true);
      formRef.current?.reset();
    }
  }, [formState?.success]);

  useEffect(() => {
    if (formState?.error) {
      setDialogType("error");
      setDialogMessage(formState.error || "An unexpected error occurred while submitting leave.");
      setDialogOpen(true);
    }
  }, [formState?.error]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (!formRef.current) return;

    const isValid = formRef.current.checkValidity();
    if (!isValid) {
      event.preventDefault();
      formRef.current.reportValidity();
      setDialogType("validation");
      setDialogMessage("Please fill in all required fields and fix any errors before submitting.");
      setDialogOpen(true);
    }
  };

  const handleClickSubmit = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setConfirmOpen(true);
  };

  const confirmSubmit = () => {
    setConfirmOpen(false);
    // Use requestSubmit so that form validations and action run normally
    formRef.current?.requestSubmit();
  };

  return (
    <>
      <form ref={formRef} action={formAction} encType="multipart/form-data" className="space-y-6" onSubmit={handleSubmit}>
        {formState?.error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{formState.error}</div>
        )}

        <div className="space-y-2">
          <Label htmlFor="employeeId" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
            Employee
          </Label>
          <Select id="employeeId" name="employeeId" required>
            <option value="">Select employee...</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} {e.employeeId ? `(${e.employeeId})` : null}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="date" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
              Date
            </Label>
            <Input id="date" name="date" type="date" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="leaveType" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
              Leave type
            </Label>
            <Select id="leaveType" name="leaveType" required>
              <option value="EMERGENCY">Emergency/Casual</option>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="reason" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
            Reason
          </Label>
          <Textarea id="reason" name="reason" rows={4} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="supportingDocuments" className="text-sm uppercase tracking-[0.35em] text-muted-foreground">
            Supporting document(s) (optional)
          </Label>
          <Input id="supportingDocuments" name="supportingDocuments[]" type="file" accept=".pdf,image/*" multiple className="h-auto" />
        </div>

        <div className="flex justify-end">
          <Button type="button" variant="default" disabled={pending} onClick={handleClickSubmit}>
            {pending ? "Submitting…" : "Submit"}
          </Button>
        </div>
      </form>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={dialogType === "success" ? "Success" : dialogType === "validation" ? "Validation" : "Error"}
        description={dialogMessage}
        size="sm"
      >
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={() => {
              setDialogOpen(false);
              if (dialogType === "success") {
                setDialogType(null);
                setDialogMessage("");
              }
            }}
          >
            OK
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm submission"
        description="Are you sure you want to submit this emergency leave record?"
        size="sm"
      >
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={confirmSubmit} disabled={pending}>
            {pending ? "Submitting…" : "Confirm"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
