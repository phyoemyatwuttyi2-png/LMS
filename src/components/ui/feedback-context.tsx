"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type FeedbackType = "success" | "error" | "info";

type Action = { label: string; variant?: "default" | "secondary" | "ghost"; href?: string; onClick?: () => void };

type State = {
  open: boolean;
  type: FeedbackType;
  title: string;
  subtitle?: string; // short bold heading like 'Success!'
  message?: string;
  actions?: Action[];
  autoClose?: boolean;
  duration?: number;
  onClose?: () => void;
};

type ContextValue = {
  show: (type: FeedbackType, title: string, message?: string, opts?: { subtitle?: string; actions?: Action[]; autoClose?: boolean; duration?: number; onClose?: () => void }) => void;
  showSuccess: (title?: string, message?: string, opts?: { subtitle?: string; actions?: Action[]; autoClose?: boolean; duration?: number; onClose?: () => void }) => void;
  showError: (title?: string, message?: string, opts?: { subtitle?: string; actions?: Action[]; autoClose?: boolean; duration?: number; onClose?: () => void }) => void;
  hide: () => void;
};

const FeedbackContext = React.createContext<ContextValue | null>(null);

export function useFeedback() {
  const ctx = React.useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback must be used within FeedbackProvider");
  return ctx;
}

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<State>({ open: false, type: "success", title: "", message: "", autoClose: true, duration: 3000 });
  const timerRef = React.useRef<number | null>(null);

  const hide = React.useCallback(() => {
    setState((s) => ({ ...s, open: false }));
    if (state.onClose) state.onClose();
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, [state]);

  const show = React.useCallback((type: FeedbackType, title: string, message?: string, opts?: { subtitle?: string; actions?: Action[]; autoClose?: boolean; duration?: number; onClose?: () => void }) => {
    const autoClose = opts?.autoClose ?? true;
    const duration = opts?.duration ?? 3000;
    setState({ open: true, type, title, subtitle: opts?.subtitle, message, actions: opts?.actions, autoClose, duration, onClose: opts?.onClose });
  }, []);

  const showSuccess = React.useCallback((title = "Submitted Successfully", message = "", opts?: any) => show("success", title, message, opts), [show]);
  const showError = React.useCallback((title = "Operation failed", message = "", opts?: any) => show("error", title, message, opts), [show]);

  React.useEffect(() => {
    if (!state.open) return;
    if (state.autoClose) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setState((s) => ({ ...s, open: false }));
        if (state.onClose) state.onClose();
      }, state.duration ?? 3000);
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [state.open, state.autoClose, state.duration, state.onClose]);

  return (
    <FeedbackContext.Provider value={{ show, showSuccess, showError, hide }}>
      {children}

      <Dialog open={state.open} onClose={() => setState((s) => ({ ...s, open: false }))} title={state.title}>
        <div className="flex flex-col items-start gap-4">
          <div className="flex items-start gap-4">
            <div className={`flex h-14 w-14 items-center justify-center rounded-full ${state.type === "success" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
              {state.type === "success" ? <Check className="h-6 w-6" /> : <X className="h-6 w-6" />}
            </div>
            <div>
              {state.subtitle ? <h3 className="text-lg font-semibold text-foreground">{state.subtitle}</h3> : null}
              <div className="mt-1 text-sm text-muted-foreground">{state.message}</div>
            </div>
          </div>

          {state.actions && state.actions.length > 0 ? (
            <div className="mt-4 flex gap-3">
              {state.actions.map((a, i) => (
                <Button
                  key={i}
                  variant={a.variant as any}
                  onClick={() => {
                    if (a.onClick) a.onClick();
                    if (a.href) window.location.href = a.href;
                    setState((s) => ({ ...s, open: false }));
                    if (state.onClose) state.onClose();
                  }}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          ) : (
            <div className="mt-3">
              <Button onClick={() => { setState((s) => ({ ...s, open: false })); if (state.onClose) state.onClose(); }}>OK</Button>
            </div>
          )}
        </div>
      </Dialog>
    </FeedbackContext.Provider>
  );
}
