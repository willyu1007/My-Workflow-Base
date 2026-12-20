/**
 * Drawer — the right-side panel for the paradigm 铁律 "do one thing → a Drawer,
 * never a page jump". Domain-agnostic: title / desc / body / footer + Escape and
 * backdrop close. Queue and Record use it for their sub-actions.
 */
"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { IconX } from "./icons.js";

interface ModalLayer {
  readonly id: string;
  readonly element: HTMLElement | null;
  readonly includeFloats: boolean;
}

/** LIFO stack of currently open non-native modal layers (Drawers, mobile drawers). */
const openModalStack: ModalLayer[] = [];
const inertBeforeModal = new Map<HTMLElement, boolean>();
let ancestorObserver: MutationObserver | null = null;
let observedParents: HTMLElement[] = [];

/** Registry of open native <dialog> elements so ToastProvider follows modals without observing document.body. */
const openDialogStack: HTMLDialogElement[] = [];
const dialogListeners = new Set<() => void>();

function notifyDialogListeners(): void {
  for (const listener of dialogListeners) listener();
}

export function subscribeOpenDialogs(listener: () => void): () => void {
  dialogListeners.add(listener);
  return () => {
    dialogListeners.delete(listener);
  };
}

export function getTopOpenDialog(): HTMLDialogElement | null {
  for (let i = openDialogStack.length - 1; i >= 0; i -= 1) {
    const candidate = openDialogStack[i];
    if (candidate?.isConnected && candidate.open) return candidate;
  }
  return null;
}

function disconnectAncestorObserver(): void {
  ancestorObserver?.disconnect();
  ancestorObserver = null;
  observedParents = [];
}

function syncModalInert(): void {
  if (typeof document === "undefined") return;
  for (const [el, wasInert] of inertBeforeModal) {
    if (!wasInert) el.removeAttribute("inert");
  }
  inertBeforeModal.clear();
  disconnectAncestorObserver();

  const topLayer = openModalStack.at(-1);
  const top = topLayer?.element;
  if (!top || !top.isConnected) return;

  const parents: HTMLElement[] = [];
  // Walk from the topmost modal root up to document.body, marking every non-ancestor
  // sibling inert so background chrome AND parent Drawers cannot receive pointer/keyboard/SR focus.
  let current: HTMLElement | null = top;
  while (current && current !== document.body && current.parentElement) {
    const parent: HTMLElement = current.parentElement;
    parents.push(parent);
    for (const child of Array.from(parent.children)) {
      if (child === current || !(child instanceof HTMLElement)) continue;
      if (child.matches(".wb-toasts, .mt-select__pop, .wb-menu2__pop--floating, .wb-create__pop--rail, .wb-sidebar__backdrop, .wb-mid__backdrop")) continue;
      if (!topLayer.includeFloats && child.matches("[data-wb-float], .wb-float-bubble")) continue;
      if (!inertBeforeModal.has(child)) {
        inertBeforeModal.set(child, child.hasAttribute("inert"));
        child.setAttribute("inert", "");
      }
    }
    current = parent;
  }

  // Keep newly mounted siblings inert while this modal stays open without observing the full subtree.
  if (typeof MutationObserver !== "undefined" && parents.length > 0) {
    ancestorObserver = new MutationObserver(() => syncModalInert());
    observedParents = parents;
    for (const parent of observedParents) {
      ancestorObserver.observe(parent, { childList: true });
    }
  }
}

/**
 * Isolates all non-ancestor DOM siblings outside `rootRef` while `active` is true,
 * including siblings inserted dynamically while the modal remains open.
 */
export function useModalInert(
  active: boolean,
  rootRef: RefObject<HTMLElement | null>,
  opts?: { readonly id?: string; readonly includeFloats?: boolean },
): void {
  const autoId = useId();
  const id = opts?.id ?? autoId;
  const includeFloats = opts?.includeFloats ?? false;
  useEffect(() => {
    if (!active) return;
    const entry: ModalLayer = { id, element: rootRef.current, includeFloats };
    openModalStack.push(entry);
    syncModalInert();
    return () => {
      const idx = openModalStack.lastIndexOf(entry);
      if (idx !== -1) openModalStack.splice(idx, 1);
      syncModalInert();
    };
  }, [active, id, rootRef, includeFloats]);
}

function isTopDrawer(id: string): boolean {
  return openModalStack.length === 0 || openModalStack[openModalStack.length - 1]?.id === id;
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
        !document.querySelector(".wb-dialog[open], .wb-menu2__pop") &&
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

/**
 * Returns genuinely visible, tab-reachable controls within `container`,
 * excluding disabled, hidden, inert, and collapsed `<details>` descendants.
 */
export function getVisibleTabbables(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]',
    ),
  ).filter((element) => {
    if (element.tabIndex < 0 || element.matches(":disabled")) return false;
    for (let parent: HTMLElement | null = element; parent && parent !== container; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (parent.hidden || parent.hasAttribute("inert") || style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      if (
        parent.tagName === "DETAILS" &&
        !parent.hasAttribute("open") &&
        !parent.querySelector(":scope > summary")?.contains(element)
      ) {
        return false;
      }
    }
    return true;
  });
}

function usePanelFocus(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
  drawerId?: string,
  previousOverride?: RefObject<Element | null>,
): void {
  useEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const previous = previousOverride?.current ?? document.activeElement;
    const controls = () => getVisibleTabbables(panel);
    const isNativeDialog = typeof HTMLDialogElement !== "undefined" && panel instanceof HTMLDialogElement;
    // Honor an explicit autofocus target (`data-wb-autofocus` or HTML `autofocus`); for non-native Drawers
    // also preserve focus if React `autoFocus` already focused a descendant on commit. Otherwise land on
    // the dialog/drawer container so Safari never paints a blurry focus halo on a header button.
    const autoTarget = panel.querySelector<HTMLElement>(
      "[data-wb-autofocus]:not([disabled]), [autofocus]:not([disabled])",
    );
    const currentActive = document.activeElement;
    if (autoTarget && controls().includes(autoTarget)) {
      autoTarget.focus();
    } else if (
      !isNativeDialog &&
      currentActive instanceof HTMLElement &&
      currentActive !== panel &&
      panel.contains(currentActive)
    ) {
      // Preserve descendant already focused by React autoFocus or a child effect.
    } else {
      panel.focus({ preventScroll: true });
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.defaultPrevented) return;
      const topDialog = Array.from(document.querySelectorAll('.wb-dialog[open]')).at(-1);
      if (topDialog && topDialog !== panel) return;
      if (drawerId && !isTopDrawer(drawerId)) return;
      const active = document.activeElement;
      // A FloatingPanel or portalled Menu above the scrim keeps its own Tab order (including Tab from an expanded menu trigger).
      if (
        active instanceof Element &&
        (active.closest("[data-wb-float], .wb-menu2__pop--floating") ||
          (!event.shiftKey &&
            active.getAttribute("aria-haspopup") === "menu" &&
            active.getAttribute("aria-expanded") === "true"))
      ) {
        return;
      }
      const candidates = controls(), first = candidates[0], last = candidates.at(-1);
      if (!first || !last) return;
      if (active === panel || !panel.contains(active) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous instanceof HTMLElement && previous.isConnected && !previous.closest("[inert]")) {
        previous.focus();
      } else if (previous instanceof HTMLElement && previous.closest(".wb-mid")) {
        const midOpener = document.querySelector<HTMLElement>(".wb-mid-burger:not([disabled])");
        if (midOpener && !midOpener.closest("[inert]")) midOpener.focus();
      }
    };
  }, [open, ref, drawerId, previousOverride]);
}

export interface DirtyClosePrompt {
  readonly title?: string;
  readonly message?: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
}

interface PanelProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly desc?: string | undefined;
  readonly children: ReactNode;
  readonly footer?: ReactNode | ((controls: Readonly<{ requestClose: () => void }>) => ReactNode);
  readonly width?: "default" | "wide";
  readonly headingLayout?: "stacked" | "inline";
  readonly headerActions?: ReactNode;
  /** When true, backdrop clicks, Escape, and the close button confirm before discarding unsaved edits. */
  readonly dirty?: boolean;
  readonly dirtyPrompt?: DirtyClosePrompt;
}

function PanelInner({ title, desc, children, footer, onClose, headingLayout = "stacked", headerActions }: Omit<PanelProps, "open" | "dirty" | "dirtyPrompt">) {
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
      {footer && <div className="wb-panel__foot">{typeof footer === "function" ? footer({ requestClose: onClose }) : footer}</div>}
    </>
  );
}

export function Drawer(props: PanelProps): React.ReactElement | null {
  const overlay = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const preGuardFocusRef = useRef<HTMLElement | null>(null);
  const prevConfirmingRef = useRef(false);
  const drawerId = useId();
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  useEffect(() => {
    if (!props.open) {
      setConfirmingDiscard(false);
      lastFocusRef.current = null;
      preGuardFocusRef.current = null;
      prevConfirmingRef.current = false;
    }
  }, [props.open]);

  useEffect(() => {
    const wasConfirming = prevConfirmingRef.current;
    prevConfirmingRef.current = confirmingDiscard;
    if (!props.open || !wasConfirming || confirmingDiscard) return;
    const target = preGuardFocusRef.current;
    preGuardFocusRef.current = null;
    const el = panel.current;
    if (target && target.isConnected && el?.contains(target)) {
      target.focus();
    } else if (el) {
      getVisibleTabbables(el)[0]?.focus();
    }
  }, [props.open, confirmingDiscard]);

  const requestClose = (): void => {
    if (props.dirty) {
      const active = document.activeElement;
      preGuardFocusRef.current =
        active instanceof HTMLElement && panel.current?.contains(active)
          ? active
          : lastFocusRef.current;
      setConfirmingDiscard(true);
      return;
    }
    props.onClose();
  };

  useModalInert(props.open, overlay, { id: drawerId });
  useEscape(props.open && !confirmingDiscard, requestClose, drawerId);
  usePanelFocus(props.open, panel, drawerId);
  if (!props.open) return null;
  return (
    <div
      ref={overlay}
      className="wb-overlay wb-overlay--right"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && props.dirty) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={panel}
        tabIndex={-1}
        className={`wb-drawer${props.width === "wide" ? " wb-drawer--wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        onFocusCapture={(e) => {
          if (e.target instanceof HTMLElement && panel.current?.contains(e.target)) {
            lastFocusRef.current = e.target;
          }
        }}
      >
        <PanelInner {...props} onClose={requestClose} />
      </div>
      <Dialog
        open={confirmingDiscard}
        title={props.dirtyPrompt?.title ?? "放弃未保存的修改"}
        onClose={() => setConfirmingDiscard(false)}
      >
        <p>{props.dirtyPrompt?.message ?? "当前还有未保存的内容，关闭后将不会保留。"}</p>
        <div className="wb-dialog__actions">
          <button type="button" className="wb-action" onClick={() => setConfirmingDiscard(false)}>
            {props.dirtyPrompt?.cancelLabel ?? "继续编辑"}
          </button>
          <button
            type="button"
            className="wb-action wb-action--danger"
            onClick={() => {
              setConfirmingDiscard(false);
              props.onClose();
            }}
          >
            {props.dirtyPrompt?.confirmLabel ?? "放弃修改"}
          </button>
        </div>
      </Dialog>
    </div>
  );
}

/** True when any Kit modal surface (Dialog or modal Drawer) is currently open. */
export function hasOpenModalLayer(): boolean {
  if (openDialogStack.length > 0) return true;
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]'));
}

export interface DialogProps extends Pick<PanelProps, "open" | "title" | "onClose" | "children" | "dirty" | "dirtyPrompt"> {
  /** Supported surface layouts: `command` anchors top-of-viewport without chrome padding and visually hides the heading; `form` widens to 32rem with compact heading spacing. */
  readonly variant?: "default" | "command" | "form" | undefined;
  /** Optional quiet eyebrow line rendered above the primary `title` (3-slot layout). */
  readonly eyebrow?: ReactNode;
  /** Optional compact description directly beneath `title` (3-slot layout). */
  readonly desc?: ReactNode;
  /** Optional unified bottom decision bar (3-slot layout; continuous porcelain surface). */
  readonly footer?: ReactNode;
  /** Renders the quiet top-right close trigger when true (defaults to true when any 3-slot prop is set, false for command). */
  readonly showClose?: boolean;
}

/** Native modal top layer with the same focus loop and restoration as Drawer. */
export function Dialog({
  open,
  title,
  onClose,
  children,
  dirty,
  dirtyPrompt,
  variant = "default",
  eyebrow,
  desc,
  footer,
  showClose,
}: DialogProps): React.ReactElement | null {
  const dialog = useRef<HTMLDialogElement>(null);
  const openerFocus = useRef<Element | null>(null);
  const continueBtn = useRef<HTMLButtonElement>(null);
  const preGuardFocus = useRef<HTMLElement | null>(null);
  const prevConfirming = useRef(false);
  const composing = useRef(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmingDiscard(false);
      preGuardFocus.current = null;
      prevConfirming.current = false;
    }
  }, [open]);

  useEffect(() => {
    const wasConfirming = prevConfirming.current;
    prevConfirming.current = confirmingDiscard;
    if (!open) return;
    if (confirmingDiscard && !wasConfirming) {
      continueBtn.current?.focus();
    } else if (!confirmingDiscard && wasConfirming) {
      const target = preGuardFocus.current;
      preGuardFocus.current = null;
      const el = dialog.current;
      if (target && target.isConnected && el?.contains(target)) {
        target.focus();
      } else if (el) {
        getVisibleTabbables(el)[0]?.focus();
      }
    }
  }, [open, confirmingDiscard]);

  const requestClose = (): void => {
    if (confirmingDiscard) {
      setConfirmingDiscard(false);
      return;
    }
    if (dirty) {
      preGuardFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  };

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    // Capture focus BEFORE showModal(), because native showModal() moves focus into the dialog.
    openerFocus.current = document.activeElement;
    element.showModal();
    openDialogStack.push(element);
    notifyDialogListeners();
    return () => {
      const idx = openDialogStack.lastIndexOf(element);
      if (idx !== -1) openDialogStack.splice(idx, 1);
      element.close();
      notifyDialogListeners();
    };
  }, [open]);
  usePanelFocus(open, dialog, undefined, openerFocus);
  if (!open) return null;
  const usesDirtyGuard = dirty !== undefined;
  const hasStructuredChrome =
    variant !== "command" &&
    (eyebrow !== undefined || desc !== undefined || footer !== undefined || showClose === true);
  const renderCloseButton = hasStructuredChrome && showClose !== false;
  const dialogClass = [
    "wb-dialog",
    variant === "command" ? "wb-dialog--command" : variant === "form" ? "wb-dialog--form" : "",
    hasStructuredChrome ? "wb-dialog--structured" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return <dialog ref={dialog} tabIndex={-1} className={dialogClass} aria-label={title}
    onCompositionStart={() => { composing.current = true; }}
    onCompositionEnd={() => { composing.current = false; }}
    onCancel={event => {
      event.preventDefault();
      if (composing.current) return;
      requestClose();
    }}
    // Select handles Escape while bubbling. Menu consumes it later at document level.
    onKeyDown={event => {
      if (event.nativeEvent.isComposing || event.keyCode === 229 || composing.current) return;
      if (event.key === "Escape" && !event.defaultPrevented && !event.currentTarget.querySelector(".wb-menu2__pop")) { event.preventDefault(); requestClose(); }
    }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) requestClose();
    }}>
    {hasStructuredChrome ? (
      <div className="wb-dialog__head">
        <div className="wb-dialog__identity">
          {eyebrow !== undefined && <div className="wb-dialog__eyebrow">{eyebrow}</div>}
          <h2 className="wb-panel__title">{title}</h2>
          {desc !== undefined && <p className="wb-dialog__desc">{desc}</p>}
        </div>
        {renderCloseButton && (
          <button type="button" className="wb-iconbtn wb-dialog__close" onClick={requestClose} aria-label="关闭">
            <IconX size={16} />
          </button>
        )}
      </div>
    ) : (
      <h2 className="wb-panel__title">{title}</h2>
    )}
    {hasStructuredChrome ? (
      <div className="wb-dialog__body wb-calm-scroll" hidden={confirmingDiscard}>
        {children}
      </div>
    ) : usesDirtyGuard ? (
      <div className="wb-dialog__body" hidden={confirmingDiscard}>{children}</div>
    ) : (
      children
    )}
    {hasStructuredChrome && footer !== undefined && !confirmingDiscard ? (
      <div className={`wb-dialog__foot${variant === "form" ? " wb-dialog__foot--sep" : ""}`}>{footer}</div>
    ) : null}
    {confirmingDiscard ? (
      <div className="wb-dialog__dirty-guard" role="alertdialog" aria-label={dirtyPrompt?.title ?? "放弃未保存的修改"}>
        <p>{dirtyPrompt?.message ?? "当前还有未保存的内容，关闭后将不会保留。"}</p>
        <div className="wb-dialog__actions">
          <button ref={continueBtn} type="button" className="wb-action" onClick={() => setConfirmingDiscard(false)}>
            {dirtyPrompt?.cancelLabel ?? "继续编辑"}
          </button>
          <button
            type="button"
            className="wb-action wb-action--danger"
            onClick={() => {
              setConfirmingDiscard(false);
              onClose();
            }}
          >
            {dirtyPrompt?.confirmLabel ?? "放弃修改"}
          </button>
        </div>
      </div>
    ) : null}
  </dialog>;
}
