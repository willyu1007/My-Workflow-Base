/**
 * Drawer — the right-side panel for the paradigm 铁律 "do one thing → a Drawer,
 * never a page jump". Domain-agnostic: title / desc / body / footer + Escape and
 * backdrop close. Queue and Record use it for their sub-actions.
 */
"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { IconX } from "./icons.js";

/** LIFO stack of currently open Drawers so nested Drawers coordinate Escape, Tab, and modal inertness. */
const openDrawerStack: Array<{ id: string; element: HTMLElement | null }> = [];
const inertBeforeDrawer = new Map<HTMLElement, boolean>();

function syncDrawerInert(): void {
  if (typeof document === "undefined") return;
  for (const [el, wasInert] of inertBeforeDrawer) {
    if (!wasInert) el.removeAttribute("inert");
  }
  inertBeforeDrawer.clear();
  const top = openDrawerStack.at(-1)?.element;
  if (!top || !top.isConnected) return;
  // Walk from the topmost Drawer overlay up to document.body, marking every non-ancestor
  // sibling inert so background chrome AND parent Drawers cannot receive pointer/keyboard/SR focus.
  let current: HTMLElement | null = top;
  while (current && current !== document.body && current.parentElement) {
    for (const child of Array.from(current.parentElement.children)) {
      if (child === current || !(child instanceof HTMLElement)) continue;
      if (child.matches(".wb-toasts, [data-wb-float], .wb-float-bubble, .mt-select__pop, .wb-menu2__pop--context")) continue;
      if (!inertBeforeDrawer.has(child)) {
        inertBeforeDrawer.set(child, child.hasAttribute("inert"));
        child.setAttribute("inert", "");
      }
    }
    current = current.parentElement;
  }
}

function useDrawerStack(open: boolean, id: string, overlayRef: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    if (!open) return;
    const entry = { id, element: overlayRef.current };
    openDrawerStack.push(entry);
    syncDrawerInert();
    return () => {
      const idx = openDrawerStack.lastIndexOf(entry);
      if (idx !== -1) openDrawerStack.splice(idx, 1);
      syncDrawerInert();
    };
  }, [open, id, overlayRef]);
}

function isTopDrawer(id: string): boolean {
  return openDrawerStack.length === 0 || openDrawerStack[openDrawerStack.length - 1]?.id === id;
}

function useEscape(open: boolean, onClose: () => void, drawerId: string): void {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      // An inner transient surface (an open Select popup) consumes Escape by
      // preventing default — the drawer must survive that press and close on
      // the next one. Under nested Drawers, only the topmost Drawer consumes Escape.
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector(".wb-dialog[open]") &&
        isTopDrawer(drawerId)
      ) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, drawerId]);
}

function usePanelFocus(open: boolean, ref: RefObject<HTMLElement | null>, drawerId?: string): void {
  useEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const previous = document.activeElement;
    const controls = () => Array.from(panel.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]',
    )).filter(element => {
      if (element.tabIndex < 0 || element.matches(":disabled")) return false;
      for (let parent: HTMLElement | null = element; parent && parent !== panel; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (parent.hidden || parent.hasAttribute("inert") || style.display === "none" || style.visibility === "hidden") return false;
        if (parent.tagName === "DETAILS" && !parent.hasAttribute("open")
          && !parent.querySelector(":scope > summary")?.contains(element)) return false;
      }
      return true;
    });
    controls()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.defaultPrevented) return;
      const topDialog = Array.from(document.querySelectorAll('.wb-dialog[open]')).at(-1);
      if (topDialog && topDialog !== panel) return;
      if (drawerId && !isTopDrawer(drawerId)) return;
      const active = document.activeElement;
      // A FloatingPanel above the scrim keeps its own Tab order.
      if (active instanceof Element && active.closest("[data-wb-float]")) return;
      const candidates = controls(), first = candidates[0], last = candidates.at(-1);
      if (!first || !last) return;
      if (!panel.contains(active) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open, ref, drawerId]);
}

interface PanelProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly desc?: string | undefined;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly width?: "default" | "wide";
  readonly headingLayout?: "stacked" | "inline";
  readonly headerActions?: ReactNode;
}

function PanelInner({ title, desc, children, footer, onClose, headingLayout = "stacked", headerActions }: Omit<PanelProps, "open">) {
  return (
    <>
      <div className="wb-panel__head">
        <div className={`wb-panel__identity wb-panel__identity--${headingLayout}`}>
          <h2 className="wb-panel__title">{title}</h2>
          {desc && <p className="wb-panel__desc">{desc}</p>}
        </div>
        {headerActions ?? <button type="button" className="wb-iconbtn" onClick={onClose} aria-label="关闭">
          <IconX size={18} />
        </button>}
      </div>
      <div className="wb-panel__body wb-calm-scroll">{children}</div>
      {footer && <div className="wb-panel__foot">{footer}</div>}
    </>
  );
}

export function Drawer(props: PanelProps): React.ReactElement | null {
  const overlay = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drawerId = useId();
  useDrawerStack(props.open, drawerId, overlay);
  useEscape(props.open, props.onClose, drawerId);
  usePanelFocus(props.open, panel, drawerId);
  if (!props.open) return null;
  return (
    <div
      ref={overlay}
      className="wb-overlay wb-overlay--right"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div ref={panel} className={`wb-drawer${props.width === "wide" ? " wb-drawer--wide" : ""}`} role="dialog" aria-modal="true" aria-label={props.title}>
        <PanelInner {...props} />
      </div>
    </div>
  );
}

/** Native modal top layer with the same focus loop and restoration as Drawer. */
export function Dialog({ open, title, onClose, children }: Pick<PanelProps, "open" | "title" | "onClose" | "children">): React.ReactElement | null {
  const dialog = useRef<HTMLDialogElement>(null);
  usePanelFocus(open, dialog);
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    element.showModal();
    return () => element.close();
  }, [open]);
  if (!open) return null;
  return <dialog ref={dialog} className="wb-dialog" aria-label={title}
    onCancel={event => { event.preventDefault(); onClose(); }}
    // Bubble phase, so an inner transient surface (an open Select) consumes Escape first.
    onKeyDown={event => {
      if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); onClose(); }
    }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    <h2 className="wb-panel__title">{title}</h2>
    {children}
  </dialog>;
}
