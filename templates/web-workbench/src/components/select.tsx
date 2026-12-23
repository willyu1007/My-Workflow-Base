/** Custom listbox portaled to body (or enclosing `<dialog>`/`[popover]`). */
"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconChevronDown } from "./icons.js";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export type SelectVariant = "field" | "action";
export type SelectSize = "md" | "sm";

/** Viewport-fixed placement for the portaled popup; `top` XOR `bottom` is set. */
interface PopPlacement {
  readonly left: number;
  readonly minWidth: number;
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly bottom?: number;
}

const POP_GAP = 4;
const POP_MAX_HEIGHT = 248;
const POP_MIN_SPACE = 160;

export function Select({
  value,
  options,
  onChange,
  disabled = false,
  ariaLabel,
  placeholder = "",
  variant = "field",
  size = "md",
  id,
  className,
}: {
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
  readonly ariaLabel?: string;
  readonly placeholder?: string;
  readonly variant?: SelectVariant;
  readonly size?: SelectSize;
  readonly id?: string;
  readonly className?: string;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [placement, setPlacement] = useState<PopPlacement | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const baseId = useId();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedLabel = selectedIndex >= 0 ? options[selectedIndex]!.label : placeholder;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent): void => {
      const target = e.target as Node;
      // Check both rootRef and portaled listRef.
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Viewport-fixed placement with horizontal clamping; tracks scroll/resize.
  useLayoutEffect(() => {
    if (!open) {
      setPlacement(null);
      return;
    }
    const VIEWPORT_MARGIN = 8;
    const place = (): void => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const below = Math.max(0, window.innerHeight - rect.bottom - POP_GAP - VIEWPORT_MARGIN);
      const above = Math.max(0, rect.top - POP_GAP - VIEWPORT_MARGIN);
      const openUp = below < POP_MIN_SPACE && above > below;
      const maxWidth = Math.max(0, window.innerWidth - VIEWPORT_MARGIN * 2);
      const measuredWidth = listRef.current?.getBoundingClientRect().width ?? 0;
      const popWidth = Math.min(maxWidth, Math.max(rect.width, measuredWidth));
      const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - popWidth - VIEWPORT_MARGIN);
      const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, maxLeft));
      const availableHeight = openUp ? above : below;
      setPlacement({
        left,
        minWidth: Math.min(rect.width, maxWidth),
        maxWidth,
        maxHeight: Math.min(POP_MAX_HEIGHT, availableHeight),
        ...(openUp
          ? { bottom: window.innerHeight - rect.top + POP_GAP }
          : { top: rect.bottom + POP_GAP }),
      });
    };
    place();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    const attachObserver = (): void => {
      if (observer && listRef.current) observer.observe(listRef.current);
    };
    const frame = typeof requestAnimationFrame === "function"
      ? requestAnimationFrame(() => {
          attachObserver();
          place();
        })
      : 0;
    if (!frame) attachObserver();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      if (frame && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const el = list?.children[activeIndex] as HTMLElement | undefined;
    if (typeof el?.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest" });
    }
    if (list && el && el.offsetHeight > 0) {
      list.style.setProperty("--wb-opt-y", `${el.offsetTop}px`);
      list.style.setProperty("--wb-opt-h", `${el.offsetHeight}px`);
      list.dataset.hasIndicator = "true";
    }
  }, [open, activeIndex, placement]);

  function openMenu(): void {
    if (disabled) return;
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    // Portal into enclosing dialog/popover so it stays interactive and avoids light-dismiss.
    const topLayerHost = triggerRef.current?.closest<HTMLElement>("dialog, [popover]");
    setHost(topLayerHost ?? document.body);
    setOpen(true);
    // Explicit focus needed for arrow keys on macOS Safari/Firefox.
    triggerRef.current?.focus();
  }

  function commit(index: number): void {
    const opt = options[index];
    if (opt) onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent): void {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, options.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
        break;
      case "Home":
        e.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        e.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        commit(activeIndex);
        break;
      case "Escape":
        e.preventDefault();
        // Stop propagation so enclosing Drawer/Dialog does not also close.
        e.stopPropagation();
        setOpen(false);
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        break;
    }
  }

  const listboxId = `${baseId}-listbox`;

  return (
    <div className={className ? `mt-selectbox ${className}` : "mt-selectbox"} ref={rootRef}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        className={[
          "mt-select",
          "mt-select--trigger",
          `mt-select--${variant}`,
          size === "sm" ? "mt-select--sm" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        {...(ariaLabel ? { "aria-label": ariaLabel } : {})}
        {...(open ? { "aria-activedescendant": `${baseId}-opt-${activeIndex}` } : {})}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        <span className="mt-select__value">{selectedLabel}</span>
        <IconChevronDown size={14} className="mt-select__caret" />
      </button>
      {open &&
        placement !== null &&
        host !== null &&
        createPortal(
          <ul
            id={listboxId}
            className="mt-select__pop"
            role="listbox"
            ref={listRef}
            data-placement={placement.top !== undefined ? "bottom" : "top"}
            style={{
              left: placement.left,
              minWidth: placement.minWidth,
              maxWidth: placement.maxWidth,
              maxHeight: placement.maxHeight,
              ...(placement.top !== undefined
                ? { top: placement.top }
                : { bottom: placement.bottom }),
            }}
            {...(ariaLabel ? { "aria-label": ariaLabel } : {})}
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${baseId}-opt-${i}`}
                role="option"
                aria-selected={o.value === value}
                className={`mt-select__option${i === activeIndex ? " is-active" : ""}${o.value === value ? " is-selected" : ""}`}
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => commit(i)}
              >
                <span className="mt-select__option-label">{o.label}</span>
                {o.value === value ? <IconCheck size={14} className="mt-select__check" /> : null}
              </li>
            ))}
          </ul>,
          host,
        )}
    </div>
  );
}
