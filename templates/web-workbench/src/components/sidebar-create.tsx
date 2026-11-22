/**
 * SidebarCreate — the quick-entry item that opens its menu. Items are supplied
 * by the scenario via ShellNav.create.
 *
 * The label defaults to 「新增」 for callers that only create; a scenario whose
 * menu also navigates passes its own, and each row carries a trailing mark
 * saying which it is.
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CreateItemDef } from "../contracts/shell-nav.js";
import { IconArrowRight, IconList, IconPlus } from "./icons.js";
import { Link } from "./nav.js";

/**
 * The trailing affordance. The menu mixes making something with going
 * somewhere, and the two read identically without it.
 */
function KindMark({
  kind = "create",
}: {
  readonly kind?: "create" | "navigate" | undefined;
}): React.ReactElement {
  return (
    <span className="wb-create__kind" aria-hidden="true">
      {kind === "create" ? <IconPlus size={13} /> : <IconArrowRight size={13} />}
    </span>
  );
}

export function SidebarCreate({
  items,
  label = "新增",
  placement = "tree",
  onNavigate,
}: {
  readonly items: readonly CreateItemDef[];
  readonly label?: string;
  readonly placement?: "tree" | "rail";
  readonly onNavigate?: () => void;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [railPos, setRailPos] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const isRail = placement === "rail";

  useLayoutEffect(() => {
    if (!open || !isRail) {
      setRailPos(null);
      return;
    }
    const updatePosition = (): void => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const popRect = popRef.current?.getBoundingClientRect();
      const popHeight = popRect && popRect.height > 0 ? popRect.height : Math.max(120, items.length * 40 + 16);
      const popWidth = popRect && popRect.width > 0 ? popRect.width : 216;
      const left = Math.max(8, Math.min(rect.right + 8, window.innerWidth - popWidth - 8));
      const top = Math.max(8, Math.min(rect.top, window.innerHeight - popHeight - 8));
      setRailPos({ top, left });
    };
    updatePosition();
    const onScroll = (): void => setOpen(false);
    const scroller = triggerRef.current?.closest(".wb-rail");
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updatePosition);
    return () => {
      scroller?.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, isRail, items.length]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent): void => {
      const target = e.target as Node;
      if (ref.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        // Claim Escape before parent mobile navigation listeners so inner menu dismisses first.
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      const menuItems = Array.from(
        popRef.current?.querySelectorAll<HTMLElement>(
          'a[href]:not([aria-disabled="true"]), button:not(:disabled):not([aria-disabled="true"])',
        ) ?? [],
      );
      if (menuItems.length === 0) return;
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const onTrigger = active === triggerRef.current;
      const idx = active ? menuItems.indexOf(active) : -1;

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!onTrigger && idx === -1) return;
        e.preventDefault();
        const next =
          idx === -1
            ? e.key === "ArrowUp"
              ? menuItems.length - 1
              : 0
            : (idx + (e.key === "ArrowUp" ? -1 : 1) + menuItems.length) % menuItems.length;
        menuItems[next]?.focus();
        return;
      }
      if (e.key === "Tab" && isRail) {
        // Keep portaled rail items next in sequential focus order after the trigger.
        if (onTrigger && !e.shiftKey) {
          e.preventDefault();
          menuItems[0]?.focus();
        } else if (idx !== -1) {
          if (e.shiftKey && idx === 0) {
            e.preventDefault();
            setOpen(false);
            triggerRef.current?.focus();
          } else if (!e.shiftKey && idx === menuItems.length - 1) {
            setOpen(false);
            triggerRef.current?.focus();
          }
        }
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, isRail]);

  const menu = open ? (
    <div
      ref={popRef}
      className={`mt-menu wb-create__pop${isRail ? " wb-create__pop--rail" : ""}`}
      role="menu"
      aria-label={label}
      style={isRail && railPos ? { top: railPos.top, left: railPos.left } : undefined}
    >
      {items.map((c) =>
        c.soon ? (
          <span
            key={c.href}
            className="mt-menu-item"
            role="menuitem"
            aria-disabled="true"
            style={{ opacity: 0.5, cursor: "not-allowed" }}
          >
            {c.icon && <span className="wb-create__lead">{c.icon}</span>}
            <span className="wb-spacer">{c.label}</span>
            <span className="wb-nav__soon">建设中</span>
            <KindMark kind={c.kind} />
          </span>
        ) : (
          <Link
            key={c.href}
            href={c.href}
            role="menuitem"
            className="mt-menu-item"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
          >
            {c.icon && <span className="wb-create__lead">{c.icon}</span>}
            <span className="wb-spacer">{c.label}</span>
            <KindMark kind={c.kind} />
          </Link>
        ),
      )}
    </div>
  ) : null;

  return (
    <div className="wb-create" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className="wb-nav__item"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="wb-nav__icon">
          <IconList />
        </span>
        <span className="wb-nav__label">{label}</span>
      </button>
      {isRail && menu && typeof document !== "undefined" ? createPortal(menu, document.body) : menu}
    </div>
  );
}
