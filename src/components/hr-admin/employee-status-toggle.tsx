"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  userId: string;
  initialActive: boolean;
};

export function EmployeeStatusToggle({ userId, initialActive }: Props) {
  const [isActive, setIsActive] = useState(initialActive);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant={isActive ? "destructive" : "secondary"}
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            try {
              const res = await fetch("/api/hr-admin/employee-status", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId, isActive: !isActive }),
              });
              if (!res.ok) throw new Error("Failed to update status");
              setIsActive((current) => !current);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Unable to update status");
            }
          });
        }}
      >
        {isActive ? "Deactivate" : "Activate"}
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
