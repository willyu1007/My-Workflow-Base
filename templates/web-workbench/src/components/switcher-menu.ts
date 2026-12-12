"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSwitcherHighlight } from "./switcher-highlight.js";

const MENU_ITEM_SELECTOR = '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])';

function menuItems(menu: HTMLDivElement | null) {
  return [...(menu?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])];
}

/** Only the open menu owns document-level keys. Each caller retains its own switching rules. */
export function useSwitcherMenu(highlight: boolean, eligible: boolean) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<"first" | "last" | null>(null);
  const { highlighted, dismiss } = useSwitcherHighlight(highlight, eligible);

  useLayoutEffect(() => {
    if (!open || !pendingFocusRef.current) return;
    const items = menuItems(popRef.current);
    const target = pendingFocusRef.current === "last" ? items.at(-1) : items[0];
    pendingFocusRef.current = null;
    target?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key === "Tab") {
        setOpen(false);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
        const items = menuItems(popRef.current);
        if (items.length === 0) return;
        e.preventDefault();
        const index = items.findIndex((item) => item === document.activeElement);
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? items.length - 1
              : index < 0
                ? e.key === "ArrowUp"
                  ? items.length - 1
                  : 0
                : (index + (e.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const trigger = {
    "aria-haspopup": "menu",
    "aria-expanded": open,
    onPointerDown: dismiss,
    onClick(event) {
      dismiss();
      if (!open && event.detail === 0) pendingFocusRef.current = "first";
      setOpen(value => !value);
    },
    onKeyDown(event) {
      if (open) return;
      const first = event.key === "ArrowDown" || event.key === "Home";
      if (!first && event.key !== "ArrowUp" && event.key !== "End") return;
      event.preventDefault();
      dismiss();
      pendingFocusRef.current = first ? "first" : "last";
      setOpen(true);
    },
  } satisfies React.ButtonHTMLAttributes<HTMLButtonElement>;

  return { open, setOpen, ref, triggerRef, popRef, highlighted, dismiss, trigger };
}
