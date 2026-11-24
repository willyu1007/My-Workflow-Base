/**
 * AccountMenu — bottom-of-sidebar account control. Sign-out is host-injected
 * (`signOutHref`); the kit owns the look, the host owns auth/routing.
 */
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconChevronDown, IconLogout } from "./icons.js";
import { Link } from "./nav.js";

/** A utility link in the account menu (e.g. 设置). Host-supplied. */
export interface AccountMenuItem {
  readonly href: string;
  readonly label: string;
  readonly icon?: ReactNode;
}

export function AccountMenu({
  accountName,
  items,
  signOutHref,
  onSignOut,
  signOutLabel = "退出登录",
  collapsed = false,
}: {
  readonly accountName: string;
  readonly items?: readonly AccountMenuItem[];
  readonly signOutHref?: string;
  readonly onSignOut?: () => void;
  readonly signOutLabel?: string;
  readonly collapsed?: boolean;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const trimmedName = accountName.trim();
  const avatarInitial = trimmedName ? Array.from(trimmedName)[0] : "我";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        // Claim Escape before parent mobile navigation listeners so only the inner menu closes.
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div className={`wb-account${collapsed ? " wb-account--collapsed" : ""}`} ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className="wb-account__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={collapsed ? accountName : undefined}
        title={collapsed ? accountName : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="wb-account__avatar" aria-hidden="true">{avatarInitial}</span>
        <span className="wb-account__name">{accountName}</span>
        <IconChevronDown size={13} className="wb-account__caret" style={{ color: "var(--fg-3)", flexShrink: 0 }} />
      </button>
      {open && (items?.length || signOutHref || onSignOut) && (
        <div className="mt-menu wb-account__pop" role="menu">
          {items?.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="mt-menu-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              {item.icon}
              <span className="wb-spacer">{item.label}</span>
            </Link>
          ))}
          {items?.length && (signOutHref || onSignOut) ? (
            <div className="mt-menu-sep" role="separator" />
          ) : null}
          {onSignOut ? (
            <button
              type="button"
              className="mt-menu-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
                onSignOut();
              }}
            >
              <IconLogout size={16} />
              <span className="wb-spacer">{signOutLabel}</span>
            </button>
          ) : signOutHref ? (
            <Link
              href={signOutHref}
              className="mt-menu-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <IconLogout size={16} />
              <span className="wb-spacer">{signOutLabel}</span>
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}
