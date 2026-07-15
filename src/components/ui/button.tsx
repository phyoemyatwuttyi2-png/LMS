"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-card text-foreground hover:bg-secondary hover:text-secondary-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "bg-transparent text-primary hover:bg-primary/10",
        link: "text-primary underline-offset-4 hover:underline",
        success: "bg-success/15 text-success hover:bg-success/20",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-9 rounded-xl px-3",
        lg: "h-12 rounded-xl px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  href?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, onClick, href, ...props }, ref) => {
  const localRef = React.useRef<HTMLButtonElement | null>(null);
  const ignoreNextNativeClick = React.useRef(false);

  // merge forwarded ref
  React.useEffect(() => {
    if (!ref) return;
    if (typeof ref === "function") ref(localRef.current);
    else (ref as React.MutableRefObject<HTMLButtonElement | null>).current = localRef.current;
  }, [ref]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (props.disabled || !onClick || props.type === "submit") return;
    const el = localRef.current;
    if (!el) return;
    // Dispatch a synthetic click immediately on pointerdown for snappier UX.
    // Then mark to ignore the next native click (to avoid double-invocation).
    try {
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
      ignoreNextNativeClick.current = true;
      e.preventDefault();
    } catch {
      // ignore
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    if (ignoreNextNativeClick.current) {
      ignoreNextNativeClick.current = false;
      return;
    }
    if (onClick) onClick(e as any);
  };

  const classes = cn(buttonVariants({ variant, size, className }));

  if (href) {
    // render as anchor for server-side links
    const { type, ...rest } = props as any;
    return (
      <a href={href} className={classes} {...rest} />
    );
  }

  return (
    <button
      ref={localRef}
      className={classes}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      {...props}
    />
  );
});
Button.displayName = "Button";

export { Button, buttonVariants };
