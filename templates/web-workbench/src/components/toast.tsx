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

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type Context, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { hasOpenFloat, subscribeOpenFloats } from "./floating-panel.js";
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

const TOAST_CONTEXT_KEY = Symbol.for("@willyu1007/web-workbench/ToastContext");
type ToastContextGlobal = typeof globalThis & {
  [TOAST_CONTEXT_KEY]?: Context<ToastApi | null>;
};
const ToastContext: Context<ToastApi | null> =
  (globalThis as ToastContextGlobal)[TOAST_CONTEXT_KEY] ??
  ((globalThis as ToastContextGlobal)[TOAST_CONTEXT_KEY] = createContext<ToastApi | null>(null));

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
  const [compactFloat, setCompactFloat] = useState(false);
  const compactFloatRef = useRef(false);
  compactFloatRef.current = compactFloat;
  const [overflowExpanded, setOverflowExpanded] = useState(false);
  const idRef = useRef(0);

  useLayoutEffect(() => {
    // Existing feedback follows kit modals via the Dialog registry (no document.body MutationObserver).
    const update = () => setDialog(currentToastDialog());
    update();
    return subscribeOpenDialogs(update);
  }, []);

  const updateCompactFloat = useCallback((nextCompact: boolean) => {
    if (compactFloatRef.current && !nextCompact) {
      // Leaving compact mode removes reading-pane tabIndex; hand off focus to a surviving button
      // inside the same toast before React commits so focus never falls to document.body (R14-2).
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active.matches(".wb-toast__title, .wb-toast__msg, .wb-toast__body")
      ) {
        const card = active.closest<HTMLElement>(".wb-toast");
        if (card) handoffToastFocus(card, active, false);
      }
    }
    compactFloatRef.current = nextCompact;
    setCompactFloat(nextCompact);
  }, []);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const mqNarrow = typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 920px)") : null;
    const check = () => {
      const floatPresent = hasOpenFloat() || document.querySelector(".wb-float") !== null;
      updateCompactFloat(Boolean(mqNarrow?.matches) && floatPresent);
    };
    check();
    const unsubFloat = subscribeOpenFloats(check);
    mqNarrow?.addEventListener?.("change", check);
    return () => {
      unsubFloat();
      mqNarrow?.removeEventListener?.("change", check);
    };
  }, [updateCompactFloat]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (next.length <= 1) setOverflowExpanded(false);
      return next;
    });
  }, []);

  const push = useCallback(
    (tone: ToastTone, title: string, msg?: string, autoClose = true, action?: ToastAction): number => {
      const id = ++idRef.current;
      setDialog(currentToastDialog());
      if (typeof window !== "undefined") {
        const mqNarrow = typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 920px)") : null;
        updateCompactFloat(Boolean(mqNarrow?.matches) && (hasOpenFloat() || document.querySelector(".wb-float") !== null));
      }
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
        if (prev.length < MAX_VISIBLE_TOASTS) return [...prev, entry];
        // Never evict the newly pushed entry: evict oldest non-busy prior toast, or oldest prior toast if all are busy.
        const prior = [...prev];
        const evictIdx = prior.findIndex((item) => item.tone !== "busy");
        if (evictIdx !== -1) prior.splice(evictIdx, 1);
        else prior.shift();
        return [...prior, entry];
      });
      return id;
    },
    [durationMs, updateCompactFloat],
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

  const listRef = useRef<HTMLDivElement>(null);
  const maxSeenIdRef = useRef<number>(0);
  const cardGeomRef = useRef<Map<number, { readonly top: number; readonly height: number }>>(new Map());
  const lastScrollTopRef = useRef(0);
  const collapsedBurst = compactFloat && !overflowExpanded && toasts.length > 1;
  // In compact mobile float mode, expanded bursts render newest-first so the latest notification
  // and its action stay at scrollTop=0 while older notifications scroll beneath it.
  const visibleToasts = collapsedBurst
    ? toasts.slice(-1)
    : compactFloat && overflowExpanded
      ? [...toasts].reverse()
      : toasts;
  const hiddenCount = toasts.length - visibleToasts.length;
  const latestId = toasts.at(-1)?.id ?? 0;

  const snapshotCardGeometry = useCallback((list: HTMLElement) => {
    const nextGeom = new Map<number, { readonly top: number; readonly height: number }>();
    for (const el of Array.from(list.querySelectorAll<HTMLElement>("[data-toast-id]"))) {
      const id = Number(el.dataset.toastId);
      if (Number.isFinite(id)) nextGeom.set(id, { top: el.offsetTop, height: el.offsetHeight });
    }
    cardGeomRef.current = nextGeom;
    lastScrollTopRef.current = list.scrollTop;
  }, []);

  const revealFocusedControl = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !list.contains(active)) return;
    // Keep any retained focused control (e.g. Retry) and its card inside the scrollport across
    // toast arrivals and viewport resizes (S14 / R10-B).
    const reveal = (node: HTMLElement) => {
      const listRect = list.getBoundingClientRect();
      const rect = node.getBoundingClientRect();
      if (listRect.height <= 0 || rect.height <= 0) return;
      if (rect.top < listRect.top) {
        list.scrollTop += rect.top - listRect.top;
      } else if (rect.bottom > listRect.bottom) {
        list.scrollTop += rect.bottom - listRect.bottom;
      }
    };
    const card = active.closest<HTMLElement>(".wb-toast");
    if (card) reveal(card);
    reveal(active);
    snapshotCardGeometry(list);
  }, [snapshotCardGeometry]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = 0;
    lastScrollTopRef.current = 0;
  }, [overflowExpanded, compactFloat]);

  useLayoutEffect(() => {
    const list = listRef.current;
    // Monotonically increasing toast IDs distinguish genuine insertions from expiries/removals (R11-1).
    const hadInsertion = latestId > maxSeenIdRef.current;
    if (latestId > maxSeenIdRef.current) maxSeenIdRef.current = latestId;
    if (!list) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && list.contains(active)) {
      revealFocusedControl();
    } else if (hadInsertion) {
      // Only reset scroll on genuine insertions: newest-first compact stacks live at top (0);
      // oldest-first stacks live at bottom (scrollHeight) so new errors stay visible without moving focus.
      list.scrollTop = compactFloat ? 0 : list.scrollHeight;
    } else {
      // Expiry/removal without a new insertion: anchor the topmost surviving visible card to its
      // exact viewport offset so removing a toast above a card being read never shifts it out of view (R12-1).
      const prevScrollTop = lastScrollTopRef.current || list.scrollTop;
      const prevGeom = cardGeomRef.current;
      if (prevScrollTop > 0 && prevGeom.size > 0) {
        const currentEls = new Map<number, HTMLElement>();
        for (const el of Array.from(list.querySelectorAll<HTMLElement>("[data-toast-id]"))) {
          const id = Number(el.dataset.toastId);
          if (Number.isFinite(id)) currentEls.set(id, el);
        }
        let anchor: { readonly prevTop: number; readonly el: HTMLElement } | null = null;
        for (const [id, geom] of prevGeom) {
          const el = currentEls.get(id);
          if (!el) continue;
          if (geom.top + geom.height > prevScrollTop + 2) {
            if (!anchor || geom.top < anchor.prevTop) {
              anchor = { prevTop: geom.top, el };
            }
          }
        }
        if (anchor) {
          const delta = anchor.el.offsetTop - anchor.prevTop;
          if (delta !== 0) {
            list.scrollTop = Math.max(0, prevScrollTop + delta);
          }
        }
      }
    }
    snapshotCardGeometry(list);
  }, [toasts, latestId, overflowExpanded, compactFloat, revealFocusedControl, snapshotCardGeometry]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof window === "undefined") return;
    let rafId = 0;
    const onReflow = () => {
      revealFocusedControl();
      snapshotCardGeometry(list);
      if (typeof window.requestAnimationFrame === "function") {
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(() => {
          revealFocusedControl();
          snapshotCardGeometry(list);
        });
      }
    };
    window.addEventListener("resize", onReflow);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(onReflow) : null;
    observer?.observe(list);
    return () => {
      window.removeEventListener("resize", onReflow);
      if (typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [revealFocusedControl, snapshotCardGeometry]);

  // One permanent disclosure sibling (never reparented across toast arrivals, removals, or viewport resizes)
  // paired with one flat keyed toast scroller so neither the disclosure nor retained Retry buttons ever lose focus.
  const showOverflow = compactFloat && toasts.length > 1;
  const feedback = <div className="wb-toasts">
    {showOverflow ? (
      <OverflowToggle
        expanded={overflowExpanded}
        hiddenCount={hiddenCount}
        onToggle={() => setOverflowExpanded((prev) => !prev)}
      />
    ) : null}
    <div
      ref={listRef}
      className="wb-toasts__list"
      onScroll={(event) => {
        lastScrollTopRef.current = event.currentTarget.scrollTop;
      }}
    >
      {visibleToasts.map((t) => (
        <ToastView
          key={t.id}
          toast={t}
          compact={compactFloat}
          onClose={() => dismiss(t.id)}
        />
      ))}
    </div>
  </div>;
  return <ToastContext.Provider value={{ notify, run, dismiss }}>
    {children}
    {dialog ? createPortal(feedback, dialog) : feedback}
  </ToastContext.Provider>;
}

function OverflowToggle({
  expanded,
  hiddenCount,
  onToggle,
}: {
  readonly expanded: boolean;
  readonly hiddenCount: number;
  readonly onToggle: () => void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const btn = btnRef.current;
    return () => {
      if (btn && document.activeElement === btn) {
        restoreViableFocus(previousFocus.current);
      }
    };
  }, []);
  return (
    <button
      ref={btnRef}
      type="button"
      className="wb-toasts__overflow"
      aria-expanded={expanded}
      onFocus={(event) => {
        if (event.relatedTarget instanceof HTMLElement && event.relatedTarget !== btnRef.current) {
          previousFocus.current = event.relatedTarget;
        }
      }}
      onClick={onToggle}
    >
      {expanded ? "仅显示最新提示" : `另有 ${hiddenCount} 条较早提示 · 查看全部`}
    </button>
  );
}

function restoreViableFocus(previous: HTMLElement | null): void {
  const activeDialog = currentToastDialog();
  if (
    previous?.isConnected &&
    !previous.closest("[inert]") &&
    (!activeDialog || activeDialog.contains(previous))
  ) {
    previous.focus();
    return;
  }
  activeDialog?.focus();
}

function handoffToastFocus(
  container: HTMLElement,
  exclude: HTMLElement | null,
  allowCompactMessage = true,
): void {
  const candidates: Array<HTMLElement | null> = [
    allowCompactMessage ? container.querySelector<HTMLElement>(".wb-toast__msg[tabindex='0']") : null,
    container.querySelector<HTMLElement>(".wb-toast__action"),
    container.querySelector<HTMLElement>("button[aria-label='关闭']"),
  ];
  for (const target of candidates) {
    if (target && target !== exclude && target.isConnected) {
      target.focus();
      return;
    }
  }
}

function ToastView({
  toast,
  compact = false,
  onClose,
}: {
  readonly toast: Toast;
  readonly compact?: boolean;
  readonly onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const titleInnerRef = useRef<HTMLSpanElement>(null);
  const msgRef = useRef<HTMLDivElement>(null);
  const msgInnerRef = useRef<HTMLSpanElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const focusHandledRef = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const [titleOverflows, setTitleOverflows] = useState(false);
  const [msgOverflows, setMsgOverflows] = useState(false);
  const [bodyOverflows, setBodyOverflows] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useLayoutEffect(() => {
    if (toast.autoCloseMs === undefined || paused) return;
    const timer = setTimeout(() => onCloseRef.current(), toast.autoCloseMs);
    return () => clearTimeout(timer);
  }, [toast.autoCloseMs, paused]);
  useLayoutEffect(() => {
    const titleEl = titleRef.current;
    const titleInner = titleInnerRef.current;
    const msgEl = msgRef.current;
    const msgInner = msgInnerRef.current;
    const bodyEl = bodyRef.current;
    if (!compact) {
      if (titleEl) titleEl.scrollTop = 0;
      if (msgEl) msgEl.scrollTop = 0;
      if (bodyEl) bodyEl.scrollTop = 0;
      setTitleOverflows(false);
      setMsgOverflows(false);
      setBodyOverflows(false);
      return;
    }
    const measure = () => {
      const stillCompact =
        typeof window !== "undefined" && typeof window.matchMedia === "function"
          ? window.matchMedia("(max-width: 920px)").matches &&
            (hasOpenFloat() || document.querySelector(".wb-float") !== null)
          : compact;
      if (toast.msg && titleEl) {
        // Compare inner content height against the cap with a >2px threshold so sub-pixel
        // glyph ascenders never create phantom scrollers or implicit Chromium Tab stops (R14-2).
        const contentHeight = Math.max(titleEl.scrollHeight, titleInner?.getBoundingClientRect().height ?? 0);
        const nextTitleOverflow = contentHeight > titleEl.clientHeight + 2;
        const msgHeight = msgEl ? Math.max(msgEl.scrollHeight, msgInner?.getBoundingClientRect().height ?? 0) : 0;
        const nextMsgOverflow = Boolean(msgEl && msgHeight > msgEl.clientHeight + 2);
        if (!nextMsgOverflow && msgEl) {
          msgEl.scrollTop = 0;
          if (document.activeElement === msgEl && containerRef.current) {
            handoffToastFocus(containerRef.current, msgEl, false);
          }
        }
        if (!nextTitleOverflow) {
          titleEl.scrollTop = 0;
          if (document.activeElement === titleEl && containerRef.current) {
            handoffToastFocus(containerRef.current, titleEl, stillCompact && nextMsgOverflow);
          }
        }
        setTitleOverflows(nextTitleOverflow);
        setMsgOverflows(nextMsgOverflow);
        setBodyOverflows(false);
      } else if (!toast.msg && bodyEl) {
        // Only turn title-only bodies into scroll containers when they meaningfully overflow (>2px),
        // keeping short titles non-scrollable so the first wheel/touch gesture scrolls the list (R14-1).
        const contentHeight = Math.max(bodyEl.scrollHeight, titleInner?.getBoundingClientRect().height ?? 0);
        const nextBodyOverflow = contentHeight > bodyEl.clientHeight + 2;
        if (!nextBodyOverflow) {
          bodyEl.scrollTop = 0;
          if (document.activeElement === bodyEl && containerRef.current) {
            handoffToastFocus(containerRef.current, bodyEl, false);
          }
        }
        setBodyOverflows(nextBodyOverflow);
        setTitleOverflows(false);
        setMsgOverflows(false);
      }
    };
    measure();
    window.addEventListener("resize", measure);
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    fonts?.addEventListener?.("loadingdone", measure);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (titleEl) observer?.observe(titleEl);
    if (titleInner) observer?.observe(titleInner);
    if (msgEl) observer?.observe(msgEl);
    if (msgInner) observer?.observe(msgInner);
    if (bodyEl) observer?.observe(bodyEl);
    return () => {
      window.removeEventListener("resize", measure);
      fonts?.removeEventListener?.("loadingdone", measure);
      observer?.disconnect();
    };
  }, [compact, toast.msg, toast.title]);
  useLayoutEffect(() => {
    const container = containerRef.current;
    return () => {
      if (focusHandledRef.current) return;
      // Removing a toast whose close or action control holds focus must restore a viable prior control.
      if (!container || !container.contains(document.activeElement)) return;
      restoreViableFocus(previousFocus.current);
    };
  }, []);
  return (
    <div
      ref={containerRef}
      data-toast-id={toast.id}
      className={`wb-toast wb-toast--${toast.tone}`}
      role={toast.tone === "error" ? "alert" : "status"}
      aria-live={toast.tone === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        setFocused(true);
        if (
          event.relatedTarget instanceof HTMLElement &&
          !containerRef.current?.contains(event.relatedTarget)
        ) {
          previousFocus.current = event.relatedTarget;
        }
      }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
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
      <div
        ref={bodyRef}
        className={`wb-toast__body${compact && !toast.msg && bodyOverflows ? " wb-toast__body--scroll" : ""}`}
        tabIndex={compact && !toast.msg && bodyOverflows ? 0 : undefined}
      >
        <div
          ref={titleRef}
          className={`wb-toast__title${compact && toast.msg && titleOverflows ? " wb-toast__title--scroll" : ""}`}
          tabIndex={compact && toast.msg && titleOverflows ? 0 : undefined}
        >
          <span ref={titleInnerRef} className="wb-toast__title-text">{toast.title}</span>
        </div>
        {toast.msg && (
          <div
            ref={msgRef}
            className={`wb-toast__msg${compact && msgOverflows ? " wb-toast__msg--scroll" : ""}`}
            tabIndex={compact && msgOverflows ? 0 : undefined}
          >
            <span ref={msgInnerRef} className="wb-toast__msg-text">{toast.msg}</span>
          </div>
        )}
      </div>
      {toast.action && (
        <button
          type="button"
          className="wb-toast__action"
          onClick={() => {
            const container = containerRef.current;
            const prev = previousFocus.current;
            const fn = toast.action?.onClick;
            fn?.();
            // Respect focus deliberately set by the callback; only restore prior focus if still inside this toast or lost to body.
            const active = document.activeElement;
            const callbackMovedFocus =
              active instanceof HTMLElement &&
              active !== document.body &&
              active !== document.documentElement &&
              !container?.contains(active);
            focusHandledRef.current = true;
            if (!callbackMovedFocus) restoreViableFocus(prev);
            onClose();
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className="wb-iconbtn" onClick={onClose} aria-label="关闭">
        <IconX size={15} />
      </button>
    </div>
  );
}
