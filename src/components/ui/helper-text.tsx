import * as React from "react";
import { cn } from "@/lib/utils";

export const HelperText = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <p className={cn("text-sm text-muted-foreground/60", className)}>{children}</p>
);

export default HelperText;
