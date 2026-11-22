/**
 * Toast — the host notification chrome. `notify()` pushes a toast (auto-closes
 * 3.8s, errors 6s); `run()` wraps an async action (busy → success / error). Tones
 * map to the wb-toast palette. Provide once near the app root (wrap your shell),
 * then call `useToast()` anywhere below it.
 *
 * NB: provide this OUTSIDE <AppShell> if your nav callbacks (onSwitch / add.onClick)
 * toast — they need useToast() in scope, so AppShell deliberately does not embed it.
 */
"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconAlert, IconCheck, IconClock, IconX } from "./icons.js";
import { getTopOpenDialog, subscribeOpenDialogs } from "./overlay.js";

export type ToastTone = "info" | "success" | "error" | "busy";

export interface ToastAction {
  readonly label: string;
  readonly onClick: () => void;
}

interface Toast {
  readonly id: number;
  readonly tone: ToastTone;
  readonly title: string;
  readonly msg?: string;
  readonly action?: ToastAction;
  readonly autoCloseMs?: number;
}

const MAX_VISIBLE_TOASTS = 3;

export interface ToastApi {
  notify: (tone: ToastTone, title: string, msg?: string, opts?: { readonly action?: ToastAction }) => number;
  /**
   * Show a busy toast, run `fn`, then resolve to success or error. Labels default
   * to Chinese ("操作已完成" / "操作失败"); override via `opts` for i18n / custom copy.
   */
  run: <T>(
    busyTitle: string,
    fn: () => Promise<T>,
    opts?: { readonly successMsg?: string; readonly errorTitle?: string; readonly errorMsg?: string },
  ) => Promise<T | undefined>;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** A native modal makes feedback outside it inert, regardless of z-index. */
function currentToastDialog(): HTMLDialogElement | null {
  const registered = getTopOpenDialog();
  if (registered) return registered;
  const focused = document.activeElement instanceof Element
    ? document.activeElement.closest<HTMLDialogElement>("dialog[open]") : null;
  return focused?.isConnected ? focused
    : Array.from(document.querySelectorAll<HTMLDialogElement>(".wb-dialog[open]")).at(-1) ?? null;
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export function ToastProvider({ children, durationMs }: {
  readonly children: ReactNode;
  /** Consumer-specific notification duration; busy work still ends with its operation. */
  readonly durationMs?: number;
}): React.ReactElement {
  const [toasts, setToasts] = useState<readonly Toast[]>([]);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const idRef = useRef(0);

  useLayoutEffect(() => {
    // Existing feedback follows kit modals via the Dialog registry (no document.body MutationObserver).
    const update = () => setDialog(currentToastDialog());
    update();
    return subscribeOpenDialogs(update);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, title: string, msg?: string, autoClose = true, action?: ToastAction): number => {
      const id = ++idRef.current;
      setDialog(currentToastDialog());
      const autoCloseMs = autoClose ? (durationMs ?? (tone === "error" || action ? 6000 : 3800)) : undefined;
      const entry: Toast = {
        id,
        tone,
        title,
        ...(msg ? { msg } : {}),
        ...(action ? { action } : {}),
        ...(autoCloseMs !== undefined ? { autoCloseMs } : {}),
      };
      setToasts((prev) => {
        const next = [...prev, entry];
        if (next.length <= MAX_VISIBLE_TOASTS) return next;
        // Evict oldest non-busy toast first so bursts never clip off the top of compact mobile viewports.
        const evictIdx = next.findIndex((item) => item.tone !== "busy");
        if (evictIdx !== -1) next.splice(evictIdx, 1);
        else next.shift();
        return next;
      });
      return id;
    },
    [durationMs],
  );

  const notify = useCallback(
    (tone: ToastTone, title: string, msg?: string, opts?: { readonly action?: ToastAction }): number =>
      push(tone, title, msg, true, opts?.action),
    [push],
  );

  const run = useCallback(
    async <T,>(
      busyTitle: string,
      fn: () => Promise<T>,
      opts?: { readonly successMsg?: string; readonly errorTitle?: string; readonly errorMsg?: string },
    ): Promise<T | undefined> => {
      const busyId = push("busy", busyTitle, undefined, false);
      try {
        const result = await fn();
        dismiss(busyId);
        push("success", busyTitle, opts?.successMsg ?? "操作已完成");
        return result;
      } catch {
        dismiss(busyId);
        push("error", opts?.errorTitle ?? "操作失败", opts?.errorMsg ?? "操作未能完成，请稍后重试。");
        return undefined;
      }
    },
    [push, dismiss],
  );

  const feedback = <div className="wb-toasts">
    {toasts.map((t) => <ToastView key={t.id} toast={t} onClose={() => dismiss(t.id)} />)}
  </div>;
  return <ToastContext.Provider value={{ notify, run, dismiss }}>
    {children}
    {dialog ? createPortal(feedback, dialog) : feedback}
  </ToastContext.Provider>;
}

function ToastView({ toast, onClose }: { readonly toast: Toast; readonly onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [paused, setPaused] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useLayoutEffect(() => {
    if (toast.autoCloseMs === undefined || paused) return;
    const timer = setTimeout(() => onCloseRef.current(), toast.autoCloseMs);
    return () => clearTimeout(timer);
  }, [toast.autoCloseMs, paused]);
  useLayoutEffect(() => {
    const button = closeButton.current;
    return () => {
      // Removing focused feedback must hand focus back to the active modal.
      if (!button || document.activeElement !== button) return;
      const dialog = currentToastDialog();
      const previous = previousFocus.current;
      if (previous?.isConnected && (!dialog || dialog.contains(previous))) previous.focus();
      if (document.activeElement === button) dialog?.focus();
    };
  }, []);
  return (
    <div
      className={`wb-toast wb-toast--${toast.tone}`}
      role={toast.tone === "error" ? "alert" : "status"}
      aria-live={toast.tone === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false); }}
    >
      <span className="wb-toast__icon">
        {toast.tone === "success" ? (
          <IconCheck size={16} style={{ color: "var(--mt-success)" }} />
        ) : toast.tone === "error" ? (
          <IconAlert size={16} style={{ color: "var(--mt-danger)" }} />
        ) : (
          <IconClock size={16} style={{ color: "var(--mt-warning)" }} />
        )}
      </span>
      <div className="wb-toast__body">
        <div className="wb-toast__title">{toast.title}</div>
        {toast.msg && <div className="wb-toast__msg">{toast.msg}</div>}
      </div>
      {toast.action && (
        <button
          type="button"
          className="wb-toast__action"
          onClick={() => {
            const fn = toast.action?.onClick;
            onClose();
            fn?.();
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button ref={closeButton} type="button" className="wb-iconbtn" onClick={onClose} aria-label="关闭"
        onFocus={event => { if (event.relatedTarget instanceof HTMLElement) previousFocus.current = event.relatedTarget; }}>
        <IconX size={15} />
      </button>
    </div>
  );
}
