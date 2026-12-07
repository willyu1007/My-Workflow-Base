/**
 * Toggle — accessible binary switch primitive over `.wb-toggle` (`.wb-toggle--sm`
 * for compact inline toolbars). Shared by SettingsFrame, FormFrame, and host
 * panels so every switch shares one carved trough + porcelain dome knob.
 */
"use client";

import { forwardRef } from "react";

export type ToggleSize = "md" | "sm";

export interface ToggleProps {
  readonly checked: boolean;
  readonly onChange: (next: boolean) => void;
  readonly disabled?: boolean;
  readonly size?: ToggleSize;
  readonly id?: string;
  readonly className?: string;
  readonly ariaLabel?: string;
  readonly ariaLabelledBy?: string;
  readonly ariaDescribedBy?: string;
}

export const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(function Toggle(
  {
    checked,
    onChange,
    disabled = false,
    size = "md",
    id,
    className,
    ariaLabel,
    ariaLabelledBy,
    ariaDescribedBy,
  },
  ref,
): React.ReactElement {
  const classes = [
    "wb-toggle",
    size === "sm" ? "wb-toggle--sm" : "",
    checked ? "wb-toggle--on" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      ref={ref}
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      className={classes}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
    >
      <span className="wb-toggle__knob" aria-hidden="true" />
    </button>
  );
});
