"use client";

import {useEffect, useLayoutEffect, useRef, useState, type ReactNode} from "react";
import {createPortal} from "react-dom";

type MenuProps = Readonly<{label: string; children: ReactNode; popClassName?: string}> & (
  Readonly<{mode?: "trigger"; trigger: ReactNode; align?: "start" | "end"; compact?: boolean; variant?: "ghost" | "button" | "pill"; triggerClassName?: string; portal?: boolean}>
  | Readonly<{mode: "context"; point: {x: number; y: number}; open: boolean; onOpenChange(open: boolean): void}>
);

const MENU_ITEM_SELECTOR = '[role="menuitem"]:not(:disabled):not([aria-disabled="true"]), [role="menuitemradio"]:not(:disabled):not([aria-disabled="true"]), [role="menuitemcheckbox"]:not(:disabled):not([aria-disabled="true"])';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
}
export function Menu(props: MenuProps): React.ReactElement {
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | "inline" | null>(null);
  const context = props.mode === "context";
  const portalled = context || props.portal !== false;
  const open = context ? props.open : triggerOpen;
  const root = useRef<HTMLDivElement>(null), pop = useRef<HTMLDivElement>(null);
  const initiator = useRef<HTMLElement | null>(null);
  const focusFirstOnOpen = useRef(false);
  const setOpen = context ? props.onOpenChange : setTriggerOpen;

  useLayoutEffect(() => {
    if (!portalled || !open) { setHost(null); return; }
    // A body portal is inert outside a native modal; use this menu's own dialog.
    // Fall back inline only when mounted in a headless tree (e.g. react-test-renderer) without a real DOM node.
    const el = root.current;
    const mounted = typeof Element !== "undefined" && el instanceof Element && el.isConnected;
    setHost(mounted ? el.closest<HTMLElement>("dialog, [popover]") ?? document.body : "inline");
  }, [portalled, open]);

  useLayoutEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !pop.current?.contains(active)) initiator.current = active instanceof HTMLElement ? active : null;
    if (context || focusFirstOnOpen.current) {
      const first = pop.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR);
      if (first) {
        focusFirstOnOpen.current = false;
        first.focus();
      }
    }
  }, [open, context, host]);

  useLayoutEffect(() => {
    if (!portalled || !open || !host || host === "inline") return;
    const position = () => {
      const element = pop.current; if (!element) return;
      const {width, height} = element.getBoundingClientRect();
      let x: number, y: number, above: number;
      if (props.mode === "context") {
        ({x, y} = props.point); above = y - height;
      } else {
        const anchor = root.current?.querySelector("button")?.getBoundingClientRect(); if (!anchor) return;
        x = props.align === "start" ? anchor.left : anchor.right - width;
        y = anchor.bottom + 6; above = anchor.top - height - 6;
      }
      const left = context && x + width > window.innerWidth - 8 ? x - width : x;
      element.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
      element.style.top = `${Math.max(8, Math.min(y + height > window.innerHeight - 8 ? above : y, window.innerHeight - height - 8))}px`;
    };
    position();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(position) : null;
    if (observer && pop.current) observer.observe(pop.current);
    if (observer && !context && root.current) observer.observe(root.current);
    window.addEventListener?.("resize", position);
    if (!context) window.addEventListener?.("scroll", position, true);
    return () => {observer?.disconnect(); window.removeEventListener?.("resize", position); window.removeEventListener?.("scroll", position, true);};
  }, [portalled, context, open, host, context ? props.point.x : 0, context ? props.point.y : 0, context ? null : props.align]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target) && !pop.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault(); setOpen(false);
        (context ? initiator.current : root.current?.querySelector("button"))?.focus();
      } else if (event.key === "Tab") {
        const focusables = [...pop.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') ?? []];
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const onTrigger = !context && active !== null && root.current?.contains(active) && !pop.current?.contains(active);
        if (onTrigger && !event.shiftKey && focusables.length > 0) {
          event.preventDefault();
          focusables[0]?.focus();
          return;
        }
        const inside = active !== null && Boolean(pop.current?.contains(active));
        const leaving = !inside || focusables.length === 0 || (event.shiftKey ? active === focusables[0] : active === focusables.at(-1));
        if (leaving) {
          setOpen(false);
          // A body-portalled trigger menu sits outside its initiator's DOM slot (and outside a Drawer/midRail);
          // return focus to the trigger so Tab never escapes to document.body or an inert sibling.
          if (portalled && host !== "inline" && !context && inside) {
            event.preventDefault();
            root.current?.querySelector("button")?.focus();
          }
        }
      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        // Keep arrow/Home/End inside embedded search inputs (CJK IME safe); Tab enters items.
        if (isEditableTarget(event.target)) return;
        const items = [...pop.current?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? []];
        if (!items.length) return;
        event.preventDefault();
        const index = items.findIndex(item => item === document.activeElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
          : index < 0 ? (event.key === "ArrowUp" ? items.length - 1 : 0)
          : (index + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey);};
  }, [open, context, setOpen, portalled, host]);

  const syncIndicator = (target: EventTarget | null) => {
    const container = pop.current;
    if (!container || !(target instanceof Element)) return;
    const item = target.closest<HTMLElement>(MENU_ITEM_SELECTOR);
    if (!item || !container.contains(item) || item.offsetHeight <= 0) return;
    const popRect = container.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const y = itemRect.top - popRect.top + container.scrollTop;
    container.style.setProperty("--wb-opt-y", `${y}px`);
    container.style.setProperty("--wb-opt-h", `${itemRect.height}px`);
    container.dataset.hasIndicator = "true";
  };
  const clearIndicator = () => {
    const container = pop.current;
    if (!container) return;
    const active = document.activeElement;
    if (active instanceof Element && container.contains(active) && active.matches(MENU_ITEM_SELECTOR)) {
      syncIndicator(active);
      return;
    }
    delete container.dataset.hasIndicator;
  };

  const floating = portalled && host !== "inline";
  const popup = open ? <div ref={pop} className={`mt-menu wb-menu2__pop${floating ? " wb-menu2__pop--floating" : ""}${context ? " wb-menu2__pop--context" : ` wb-menu2__pop--${props.align ?? "end"}`}${props.popClassName ? ` ${props.popClassName}` : ""}`}
    role="menu" aria-label={props.label}
    onMouseMove={event => syncIndicator(event.target)}
    onMouseLeave={clearIndicator}
    onFocus={event => syncIndicator(event.target)}
    onBlur={clearIndicator}
    onClick={() => {
      const shouldRestore = !context && Boolean(pop.current?.contains(document.activeElement));
      setOpen(false);
      // A selected item unmounts before a consumer dialog captures its return focus; restore in both portal and inline modes unless the action moved focus elsewhere.
      if (shouldRestore) root.current?.querySelector("button")?.focus();
    }}>{props.children}</div> : null;
  return <div className="wb-menu2" ref={root}>
    {!context && <button type="button" className={`wb-menu2__btn${props.variant === "button" ? " wb-menu2__btn--button" : props.variant === "pill" ? " wb-menu2__btn--pill" : ""}${props.compact ? " wb-menu2__btn--compact" : ""}${open ? " wb-menu2__btn--on" : ""}${props.triggerClassName ? ` ${props.triggerClassName}` : ""}`}
      aria-haspopup="menu" aria-expanded={open} aria-label={props.label}
      onKeyDown={event => {
        if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          event.preventDefault();
          focusFirstOnOpen.current = true;
          setOpen(true);
        }
      }}
      onClick={event => {
        if (!open && event.detail === 0) focusFirstOnOpen.current = true;
        else focusFirstOnOpen.current = false;
        setOpen(!open);
      }}>{props.trigger}</button>}
    {!portalled ? popup : popup && host === "inline" ? popup : popup && host !== null && host !== "inline" ? createPortal(popup, host) : null}
  </div>;
}
