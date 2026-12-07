/**
 * ActionButton — the canonical tactile micro-bevel action used in Scene toolbars,
 * rows, and dialogs. Supports `ghost` (default secondary bevel), `primary` (cobalt),
 * `danger` (solid crimson), and `danger-soft` (light crimson row action).
 * Renders a `Link` when `href` is set, else a `button`.
 */
"use client";

import type { ReactNode } from "react";
import { Link } from "./nav.js";

export function ActionButton({
  children,
  kind = "ghost",
  type = "button",
  href,
  onClick,
  icon,
  ariaLabel,
  disabled,
}: {
  readonly children: ReactNode;
  readonly kind?: "primary" | "ghost" | "danger" | "danger-soft";
  readonly type?: "button" | "submit" | "reset";
  readonly href?: string;
  readonly onClick?: () => void;
  readonly icon?: ReactNode;
  readonly ariaLabel?: string;
  readonly disabled?: boolean;
}): React.ReactElement {
  const className = `wb-action${
    kind === "primary"
      ? " wb-action--primary"
      : kind === "danger"
        ? " wb-action--danger"
        : kind === "danger-soft"
          ? " wb-action--danger-soft"
          : ""
  }`;
  const body = (
    <>
      {icon && <span className="wb-action__icon">{icon}</span>}
      {children}
    </>
  );
  if (href && !disabled) {
    return (
      <Link href={href} className={className} aria-label={ariaLabel} {...(onClick ? { onClick } : {})}>
        {body}
      </Link>
    );
  }
  return (
    <button
      type={type}
      className={className}
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
    >
      {body}
    </button>
  );
}
