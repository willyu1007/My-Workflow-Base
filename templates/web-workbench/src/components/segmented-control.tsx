"use client";
import { useRef } from "react";

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly count?: number;
  readonly disabled?: boolean;
}

export type SegmentedSize = "md" | "sm";

export interface SegmentedControlProps<T extends string> {
  readonly label: string;
  readonly value: T | null;
  readonly options: readonly SegmentedOption<T>[];
  readonly onChange: (value: T) => void;
  readonly disabled?: boolean;
  readonly size?: SegmentedSize;
  readonly className?: string;
}

/**
 * Radio-semantics segmented choice control with roving tabIndex and arrow-key
 * navigation over the shared `.wb-segmented` surface.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  size = "md",
  className,
}: SegmentedControlProps<T>): React.ReactElement {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const firstEnabled = options.findIndex((option) => !option.disabled);
  // Keep tabIndex=0 on the active radio even while whole-group `disabled` (e.g. saving/busy) is true
  // so keyboard focus never drops to document.body during async saves.
  const focusableIndex = selectedIndex >= 0 && !options[selectedIndex]?.disabled ? selectedIndex : firstEnabled;

  const move = (from: number, delta: 1 | -1): void => {
    if (disabled || options.length === 0) return;
    for (let step = 1; step <= options.length; step += 1) {
      const next = (from + delta * step + options.length) % options.length;
      const option = options[next];
      if (option && !option.disabled) {
        onChange(option.value);
        buttons.current[next]?.focus();
        return;
      }
    }
  };

  const moveToBoundary = (edge: "start" | "end"): void => {
    if (disabled || options.length === 0) return;
    const indices = options.map((_, i) => i);
    const ordered = edge === "start" ? indices : indices.reverse();
    const target = ordered.find((i) => !options[i]?.disabled);
    if (target === undefined) return;
    const option = options[target];
    if (!option) return;
    onChange(option.value);
    buttons.current[target]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled ? "true" : undefined}
      className={[
        "wb-segmented",
        size === "sm" ? "wb-segmented--sm" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        const permanentlyDisabled = Boolean(option.disabled);
        const itemDisabled = disabled || permanentlyDisabled;
        return (
          <button
            key={option.value}
            ref={(node) => { buttons.current[index] = node; }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-disabled={itemDisabled ? "true" : undefined}
            disabled={permanentlyDisabled}
            tabIndex={index === focusableIndex ? 0 : -1}
            className={checked ? "wb-segmented__item wb-segmented__item--active" : "wb-segmented__item"}
            onClick={() => { if (!itemDisabled) onChange(option.value); }}
            onKeyDown={(event) => {
              if (itemDisabled) {
                if (event.key === " " || event.key === "Enter" || event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") {
                  event.preventDefault();
                }
                return;
              }
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(index, -1);
              } else if (event.key === "Home") {
                event.preventDefault();
                moveToBoundary("start");
              } else if (event.key === "End") {
                event.preventDefault();
                moveToBoundary("end");
              }
            }}
          >
            {option.label}
            {option.count !== undefined ? (
              <span className={option.count === 0 ? "wb-segmented__count wb-segmented__count--zero" : "wb-segmented__count"}>
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
