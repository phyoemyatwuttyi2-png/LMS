"use client";

import * as React from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

type Props = {
  open: boolean;
  title?: string;
  message?: string;
  okLabel?: string;
  onClose: () => void;
};

export default function SuccessDialog({ open, title = "Submitted Successfully", message = "", okLabel = "OK", onClose }: Props) {
  const okRef = React.useRef<HTMLButtonElement | null>(null);
  React.useEffect(() => {
    if (open) okRef.current?.focus();
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Check className="h-6 w-6" />
        </div>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
        <div className="mt-3">
          <Button ref={okRef} onClick={onClose}>{okLabel}</Button>
        </div>
      </div>
    </Dialog>
  );
}
