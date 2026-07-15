import { cn } from "@/lib/utils";

const variants = {
  default: "bg-primary/15 text-primary",
  outline: "border border-border bg-card text-foreground",
  success: "bg-success/15 text-success",
  warning: "bg-amber-100 text-amber-800",
  danger: "bg-destructive/15 text-destructive",
  destructive: "bg-destructive/15 text-destructive",
  secondary: "bg-secondary/15 text-secondary", // added secondary support
  muted: "bg-muted text-muted-foreground",
  accent: "bg-accent/20 text-accent-foreground",
};

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: "default" | "outline" | "success" | "warning" | "danger" | "destructive" | "secondary" | "muted" | "accent";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", variants[variant], className)}>
      {children}
    </span>
  );
}
