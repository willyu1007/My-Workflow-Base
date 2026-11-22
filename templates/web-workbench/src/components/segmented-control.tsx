"use client";
import { useRef } from "react";

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  readonly label: string;
  readonly value: T | null;
  readonly options: readonly SegmentedOption<T>[];
  readonly onChange: (value: T) => void;
  readonly disabled?: boolean;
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
  className,
}: SegmentedControlProps<T>): React.ReactElement {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const firstEnabled = options.findIndex((option) => !disabled && !option.disabled);
  const focusableIndex = selectedIndex >= 0 && !options[selectedIndex]?.disabled && !disabled ? selectedIndex : firstEnabled;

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

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={className ? `wb-segmented ${className}` : "wb-segmented"}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        const itemDisabled = disabled || Boolean(option.disabled);
        return (
          <button
            key={option.value}
            ref={(node) => { buttons.current[index] = node; }}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={itemDisabled}
            tabIndex={index === focusableIndex ? 0 : -1}
            className={checked ? "wb-segmented__item wb-segmented__item--active" : "wb-segmented__item"}
            onClick={() => { if (!itemDisabled) onChange(option.value); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(index, -1);
              }
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
