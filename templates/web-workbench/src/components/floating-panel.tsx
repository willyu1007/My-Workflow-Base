/**
 * FloatingPanel — a non-modal companion that stays beside the work instead of
 * replacing it. Collapsed it is a round button pinned bottom-right; open it is a
 * panel the user can drag by its header. It sits above the Drawer scrim (layer
 * 85) so it stays usable while a Drawer task is open, and the Drawer's focus
 * loop leaves it alone. A native Dialog still covers it.
 *
 * The host owns `open` and the content; the kit owns placement, dragging,
 * Escape/collapse and focus return. Position lives in component memory only.
 * At ≤920px the panel becomes a bottom sheet and does not drag; collapsing is
 * the non-gesture way to move it out of the way.
 */
"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { IconChevronDown } from "./icons.js";

export interface FloatingPanelProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Header title, the collapsed button's name and its tooltip. */
  readonly title: string;
  /** Decorative mark shown in the button and the header. */
  readonly icon: ReactNode;
  /** Collapsed only: shows the attention dot and joins the button's name, e.g. "有新回答". */
  readonly notice?: string | undefined;
  /** Collapsed only: work in progress. */
  readonly busy?: boolean | undefined;
  /** Suppress the bottom-right floating bubble when the host owns its own trigger (e.g. topbar action). */
  readonly hideLauncher?: boolean | undefined;
  /** External trigger to restore focus to on collapse when `hideLauncher` is set and panel content uses `autoFocus`. */
  readonly returnFocusTo?: RefObject<HTMLElement | null> | undefined;
  /** Controls placed before the collapse button. */
  readonly headerActions?: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}

type Point = { readonly x: number; readonly y: number };
type Size = { readonly width: number; readonly height: number };
const EDGE = 8;
const MIN_WIDTH = 340;
const MIN_HEIGHT = 360;
const MAX_WIDTH = 720;
const MAX_HEIGHT = 840;
const SHEET = "(max-width: 920px)";
const isSheet = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(SHEET).matches;

let openFloatCount = 0;
const floatListeners = new Set<() => void>();
function notifyFloatListeners(): void {
  for (const fn of floatListeners) fn();
}

/** True when any Kit FloatingPanel is currently open. */
export function hasOpenFloat(): boolean {
  return openFloatCount > 0;
}

/** Subscribe to FloatingPanel open/close transitions (used by ToastProvider on compact mobile viewports). */
export function subscribeOpenFloats(listener: () => void): () => void {
  floatListeners.add(listener);
  return () => { floatListeners.delete(listener); };
}

function clamp(point: Point, panel: HTMLElement): Point {
  const maxX = Math.max(EDGE, window.innerWidth - panel.offsetWidth - EDGE);
  const maxY = Math.max(EDGE, window.innerHeight - panel.offsetHeight - EDGE);
  return { x: Math.min(Math.max(point.x, EDGE), maxX), y: Math.min(Math.max(point.y, EDGE), maxY) };
}

export function FloatingPanel({ open, onOpenChange, title, icon, notice, busy, hideLauncher, returnFocusTo, headerActions, footer, children }: FloatingPanelProps): React.ReactElement | null {
  const panel = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const drag = useRef<{ readonly id: number; readonly from: Point; readonly start: Point } | null>(null);
  const resize = useRef<{
    readonly id: number;
    readonly from: Point;
    readonly anchorRight: number;
    readonly anchorBottom: number;
    readonly startWidth: number;
    readonly startHeight: number;
    readonly wasPlaced: boolean;
  } | null>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const wasOpen = useRef(open);

  // Capture the active opener BEFORE commit so child `autoFocus` cannot overwrite `document.activeElement` first.
  if (open && !wasOpen.current && typeof document !== "undefined") {
    const current = document.activeElement;
    if (current instanceof HTMLElement && !panel.current?.contains(current)) {
      opener.current = current;
    }
  }

  useEffect(() => {
    if (!open) return;
    openFloatCount += 1;
    notifyFloatListeners();
    return () => {
      openFloatCount = Math.max(0, openFloatCount - 1);
      notifyFloatListeners();
    };
  }, [open]);

  useEffect(() => {
    const opened = open && !wasOpen.current, collapsed = !open && wasOpen.current;
    wasOpen.current = open;
    if (opened) {
      const current = document.activeElement;
      if (current instanceof HTMLElement && !panel.current?.contains(current)) opener.current = current;
      // A host control marked autoFocus wins; otherwise the panel itself takes focus.
      if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    }
    // Collapsing removed the focused control: give focus back to the bubble or host trigger.
    if (collapsed && (!document.activeElement || document.activeElement === document.body)) {
      if (bubble.current) bubble.current.focus();
      else if (returnFocusTo?.current?.isConnected) returnFocusTo.current.focus();
      else if (opener.current?.isConnected) opener.current.focus();
    }
  }, [open, returnFocusTo]);

  useEffect(() => {
    if (!open || (!position && !size)) return;
    // Keep a dragged or resized panel on screen; the narrow sheet ignores custom bounds.
    const onResize = () => {
      const element = panel.current;
      if (isSheet()) {
        setPosition(null);
        setSize(null);
        return;
      }
      setSize((current) => {
        if (!current) return null;
        const maxW = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, window.innerWidth - EDGE * 2));
        const maxH = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, window.innerHeight - EDGE * 2));
        const width = Math.min(current.width, maxW);
        const height = Math.min(current.height, maxH);
        return width === current.width && height === current.height ? current : { width, height };
      });
      if (element) setPosition((current) => current && clamp(current, element));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, position, size]);

  if (!open) {
    if (hideLauncher) return null;
    return (
      <button ref={bubble} type="button" data-wb-float=""
        className={`wb-float-bubble${busy ? " wb-float-bubble--busy" : ""}`}
        aria-label={notice ? `${title}，${notice}` : title} aria-busy={busy || undefined}
        onClick={() => onOpenChange(true)}>
        <span className="wb-float-bubble__icon" aria-hidden="true">{icon}</span>
        {notice && <span className="wb-float-bubble__dot" aria-hidden="true" />}
        <span className="wb-float-bubble__tip" aria-hidden="true">{title}</span>
      </button>
    );
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // An inner popup that consumed Escape keeps the panel; otherwise collapse,
    // and claim the key so an open Drawer underneath stays open.
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    onOpenChange(false);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target as Element;
    if (event.button !== 0 || target.closest("button, a, input, select, textarea, .wb-float__resize") || isSheet() || !panel.current) return;
    const rect = panel.current.getBoundingClientRect();
    drag.current = { id: event.pointerId, from: { x: event.clientX, y: event.clientY }, start: { x: rect.left, y: rect.top } };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!active || active.id !== event.pointerId || !panel.current) return;
    setPosition(clamp({ x: active.start.x + event.clientX - active.from.x, y: active.start.y + event.clientY - active.from.y }, panel.current));
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  };
  const onResizePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || isSheet() || !panel.current) return;
    event.stopPropagation();
    const rect = panel.current.getBoundingClientRect();
    resize.current = {
      id: event.pointerId,
      from: { x: event.clientX, y: event.clientY },
      anchorRight: rect.right,
      anchorBottom: rect.bottom,
      startWidth: rect.width,
      startHeight: rect.height,
      wasPlaced: position !== null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setResizing(true);
  };
  const onResizePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = resize.current;
    if (!active || active.id !== event.pointerId) return;
    const maxW = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, active.anchorRight - EDGE));
    const maxH = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, active.anchorBottom - EDGE));
    const width = Math.round(Math.min(maxW, Math.max(MIN_WIDTH, active.startWidth - (event.clientX - active.from.x))));
    const height = Math.round(Math.min(maxH, Math.max(MIN_HEIGHT, active.startHeight - (event.clientY - active.from.y))));
    setSize({ width, height });
    if (active.wasPlaced) {
      setPosition({ x: Math.max(EDGE, active.anchorRight - width), y: Math.max(EDGE, active.anchorBottom - height) });
    }
  };
  const endResize = (event: PointerEvent<HTMLDivElement>) => {
    if (resize.current?.id !== event.pointerId) return;
    resize.current = null;
    setResizing(false);
  };

  const panelStyle = position || size
    ? {
      ...(position ? { left: position.x, top: position.y } : {}),
      ...(size ? { width: size.width, height: size.height } : {}),
    }
    : undefined;

  return (
    <div ref={panel} data-wb-float="" role="dialog" aria-modal="false" aria-label={title} tabIndex={-1} onKeyDown={onKeyDown}
      className={`wb-float${position ? " wb-float--placed" : ""}${dragging ? " wb-float--dragging" : ""}${resizing ? " wb-float--resizing" : ""}`}
      style={panelStyle}>
      <div
        className="wb-float__resize"
        aria-hidden="true"
        onPointerDown={onResizePointerDown}
        onPointerMove={onResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
      />
      <div className="wb-float__head" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
        <span className="wb-float__grip" aria-hidden="true" />
        <span className="wb-float__icon" aria-hidden="true">{icon}</span>
        <h2 className="wb-float__title">{title}</h2>
        {headerActions}
        <button type="button" className="wb-iconbtn" aria-label="收起" title="收起" onClick={() => onOpenChange(false)}>
          <IconChevronDown size={18} />
        </button>
      </div>
      <div className="wb-float__body">{children}</div>
      {footer && <div className="wb-float__foot">{footer}</div>}
    </div>
  );
}
