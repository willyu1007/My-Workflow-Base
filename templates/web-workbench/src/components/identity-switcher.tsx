/**
 * IdentitySwitcher — the topbar-right chip naming the role this session is bound
 * to. Presentational: the host injects the roles and `onSwitch`; binding and
 * routing stay host-side.
 *
 * Sits opposite the scenario switcher so the topbar reads as one identity line
 * (场景 › 页面 … 角色). A role is not a permission — the chip states which
 * viewpoint the page is rendered from, nothing more.
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { IdentityConfig, IdentityRef } from "../contracts/shell-nav.js";
import { IconCheck, IconChevronDown } from "./icons.js";
import { Link } from "./nav.js";
import { useSwitcherHighlight } from "./switcher-highlight.js";

const MENU_ITEM_SELECTOR = '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])';

/** Label over its surface note — the shape both menu tiers use. */
function Entry({ role }: { readonly role: IdentityRef }): React.ReactElement {
  return (
    <span className="wb-spacer wb-identity__entry">
      <span>{role.label}</span>
      {role.surface && <span className="wb-identity__surface">{role.surface}</span>}
    </span>
  );
}

export function IdentitySwitcher({
  identity,
}: {
  readonly identity: IdentityConfig;
}): React.ReactElement {
  const {
    current,
    others,
    onSwitch,
    othersLabel = "该账号的其他角色",
    footerAction,
    highlight = false,
  } = identity;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<"first" | "last" | null>(null);
  const hasOthers = Boolean(others && others.length > 0);
  const { highlighted, dismiss } = useSwitcherHighlight(highlight, hasOthers);

  useLayoutEffect(() => {
    if (!open || !pendingFocusRef.current) return;
    const items = [...(popRef.current?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])];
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
        const items = [...(popRef.current?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])];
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

  function switchTo(key: string): void {
    dismiss();
    setOpen(false);
    triggerRef.current?.focus();
    if (key === current.key) {
      return;
    }
    onSwitch?.(key);
  }

  return (
    <div className="wb-identity" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className={`wb-identity__btn${highlighted ? " wb-switcher--highlight" : ""}`}
        data-wb-highlight={highlighted ? "true" : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerDown={dismiss}
        onClick={(e) => {
          dismiss();
          if (!open && e.detail === 0) pendingFocusRef.current = "first";
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (open) return;
          if (e.key === "ArrowDown" || e.key === "Home") {
            e.preventDefault();
            dismiss();
            pendingFocusRef.current = "first";
            setOpen(true);
          } else if (e.key === "ArrowUp" || e.key === "End") {
            e.preventDefault();
            dismiss();
            pendingFocusRef.current = "last";
            setOpen(true);
          }
        }}
      >
        <span className="wb-identity__name">{current.label}</span>
        <IconChevronDown size={13} style={{ color: "var(--mt-stone)", flexShrink: 0 }} />
      </button>
      {open && (
        <div ref={popRef} className="mt-menu wb-identity__pop" role="menu" aria-label="当前角色与切换">
          <p className="wb-menu-label">当前角色</p>
          <div className="mt-menu-item wb-identity__static">
            <Entry role={current} />
            <IconCheck size={14} style={{ color: "var(--mt-orange-700)", flexShrink: 0 }} />
          </div>
          {hasOthers && others && (
            <>
              <div className="mt-menu-sep" />
              <p className="wb-menu-label">{othersLabel}</p>
              {others.map((role) =>
                onSwitch ? (
                  <button
                    key={role.key}
                    type="button"
                    className="mt-menu-item"
                    role="menuitem"
                    onClick={() => switchTo(role.key)}
                  >
                    <Entry role={role} />
                  </button>
                ) : (
                  <div key={role.key} className="mt-menu-item wb-identity__static">
                    <Entry role={role} />
                  </div>
                ),
              )}
            </>
          )}
          {footerAction && (
            <>
              <div className="mt-menu-sep" />
              {footerAction.href ? (
                <Link
                  href={footerAction.href}
                  className="mt-menu-item"
                  role="menuitem"
                  onClick={() => {
                    dismiss();
                    setOpen(false);
                  }}
                >
                  <span className="wb-spacer">{footerAction.label}</span>
                </Link>
              ) : (
                <button
                  type="button"
                  className="mt-menu-item"
                  role="menuitem"
                  onClick={() => {
                    dismiss();
                    setOpen(false);
                    footerAction.onClick?.();
                  }}
                >
                  <span className="wb-spacer">{footerAction.label}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
