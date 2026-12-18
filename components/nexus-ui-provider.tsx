"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from "lucide-react";

type FeedbackKind = "success" | "error" | "warning" | "info";
type FeedbackInput = { title?: string; message: string; duration?: number };
type ConfirmInput = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};
type FeedbackItem = FeedbackInput & { id: number; kind: FeedbackKind };
type NexusUIContextValue = {
  success: (input: FeedbackInput | string) => void;
  error: (input: FeedbackInput | string) => void;
  warning: (input: FeedbackInput | string) => void;
  info: (input: FeedbackInput | string) => void;
  confirm: (input: ConfirmInput) => Promise<boolean>;
};

const NexusUIContext = createContext<NexusUIContextValue | null>(null);
let nextFeedbackId = 0;

export function NexusUIProvider({ children }: { children: ReactNode }) {
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [confirmation, setConfirmation] = useState<ConfirmInput | null>(null);
  const resolver = useRef<((accepted: boolean) => void) | null>(null);

  const notify = useCallback((kind: FeedbackKind, input: FeedbackInput | string) => {
    const normalized = typeof input === "string" ? { message: input } : input;
    const item: FeedbackItem = { ...normalized, id: ++nextFeedbackId, kind };
    setFeedback(current => [...current.slice(-2), item]);
  }, []);

  const success = useCallback((input: FeedbackInput | string) => notify("success", input), [notify]);
  const error = useCallback((input: FeedbackInput | string) => notify("error", input), [notify]);
  const warning = useCallback((input: FeedbackInput | string) => notify("warning", input), [notify]);
  const info = useCallback((input: FeedbackInput | string) => notify("info", input), [notify]);

  useEffect(() => {
    if (!feedback.length) return;
    const timers = feedback.map(item => window.setTimeout(() => {
      setFeedback(current => current.filter(entry => entry.id !== item.id));
    }, item.duration ?? 4200));
    return () => timers.forEach(window.clearTimeout);
  }, [feedback]);

  const confirm = useCallback((input: ConfirmInput) => {
    if (resolver.current) resolver.current(false);
    setConfirmation(input);
    return new Promise<boolean>(resolve => { resolver.current = resolve; });
  }, []);

  const settleConfirmation = useCallback((accepted: boolean) => {
    const finish = resolver.current;
    resolver.current = null;
    setConfirmation(null);
    finish?.(accepted);
  }, []);

  const value: NexusUIContextValue = { success, error, warning, info, confirm };

  return (
    <NexusUIContext.Provider value={value}>
      {children}
      <div className="nexus-feedback-stack" aria-live="polite" aria-relevant="additions removals">
        {feedback.map(item => {
          const Icon = item.kind === "success" ? CheckCircle2 : item.kind === "error" ? AlertCircle : item.kind === "warning" ? ShieldAlert : Info;
          const title = item.title ?? ({ success: "Imefanikiwa", error: "Imeshindikana", warning: "Tahadhari", info: "Taarifa" }[item.kind]);
          return (
            <section className={`nexus-feedback nexus-feedback-${item.kind}`} key={item.id} role={item.kind === "error" ? "alert" : "status"}>
              <span className="nexus-feedback-icon"><Icon size={21} strokeWidth={2.2}/></span>
              <span className="nexus-feedback-copy"><strong>{title}</strong><span>{item.message}</span></span>
              <button type="button" className="nexus-feedback-close" aria-label="Funga ujumbe" onClick={() => setFeedback(current => current.filter(entry => entry.id !== item.id))}><X size={17}/></button>
            </section>
          );
        })}
      </div>
      {confirmation && (
        <div className="nexus-confirm-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) settleConfirmation(false); }}>
          <section className="nexus-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="nexus-confirm-title" aria-describedby="nexus-confirm-message">
            <span className={`nexus-confirm-icon ${confirmation.destructive ? "is-danger" : ""}`}><ShieldAlert size={25}/></span>
            <h2 id="nexus-confirm-title">{confirmation.title}</h2>
            <p id="nexus-confirm-message">{confirmation.message}</p>
            <div className="nexus-confirm-actions">
              <button type="button" className="nexus-confirm-cancel" onClick={() => settleConfirmation(false)}>{confirmation.cancelLabel ?? "Ghairi"}</button>
              <button type="button" className={`nexus-confirm-accept ${confirmation.destructive ? "is-danger" : ""}`} onClick={() => settleConfirmation(true)}>{confirmation.confirmLabel ?? "Endelea"}</button>
            </div>
          </section>
        </div>
      )}
    </NexusUIContext.Provider>
  );
}

export function useNexusUI() {
  const context = useContext(NexusUIContext);
  if (!context) throw new Error("useNexusUI must be used inside NexusUIProvider.");
  return context;
}
