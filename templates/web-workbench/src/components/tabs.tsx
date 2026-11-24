"use client";

import { useId, useRef, useState, type ReactNode } from "react";

export interface TabItem {
  readonly key: string;
  readonly label: string;
  readonly count?: number;
  readonly content?: ReactNode;
  readonly disabled?: boolean;
}

export function Tabs({
  items,
  initialKey,
  activeKey,
  onChange,
  label,
  idBase,
  externalPanelId,
  disabled = false,
}: {
  readonly items: readonly TabItem[];
  readonly initialKey?: string;
  /** Controlled active tab key. When provided, `onChange` receives user selections. */
  readonly activeKey?: string;
  readonly onChange?: (key: string) => void;
  readonly label?: string;
  /** Optional stable ID prefix for tab (`${idBase}-tab-${key}`) and panel (`${idBase}-panel-${key}`) linkage. */
  readonly idBase?: string;
  /** ID of an externally rendered `role="tabpanel"` controlled by these tabs when `item.content` is omitted. */
  readonly externalPanelId?: string;
  /** Disables tab selection and arrow-key traversal (e.g. while an in-flight mutation is pending). */
  readonly disabled?: boolean;
}): React.ReactElement {
  const reactId = useId();
  const prefix = idBase ?? reactId;
  const [uncontrolled, setUncontrolled] = useState(initialKey ?? items[0]?.key ?? "");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = activeKey ?? uncontrolled;
  const current = items.find((t) => t.key === active) ?? items[0];

  const isDisabled = (item: TabItem): boolean => disabled || Boolean(item.disabled);

  const select = (item: TabItem): void => {
    if (isDisabled(item)) return;
    if (activeKey === undefined) setUncontrolled(item.key);
    onChange?.(item.key);
  };

  return (
    <div>
      <div
        className="wb-segmented"
        role="tablist"
        aria-label={label}
        aria-disabled={disabled || undefined}
        style={current?.content !== undefined ? { marginBottom: 24 } : undefined}
        onKeyDown={(event) => {
          if (disabled) {
            if (["ArrowRight", "ArrowLeft", "Home", "End", "Enter", " "].includes(event.key)) {
              event.preventDefault();
            }
            return;
          }
          if (!items.length) return;
          const enabledIndices = items.flatMap((item, i) => (isDisabled(item) ? [] : [i]));
          if (!enabledIndices.length) return;
          const activePos = enabledIndices.indexOf(items.findIndex((t) => t.key === active));
          const currentPos = activePos === -1 ? 0 : activePos;
          let nextPos: number | null = null;
          if (event.key === "ArrowRight") nextPos = (currentPos + 1) % enabledIndices.length;
          else if (event.key === "ArrowLeft") nextPos = (currentPos - 1 + enabledIndices.length) % enabledIndices.length;
          else if (event.key === "Home") nextPos = 0;
          else if (event.key === "End") nextPos = enabledIndices.length - 1;
          if (nextPos === null) return;
          event.preventDefault();
          const nextIdx = enabledIndices[nextPos];
          if (nextIdx === undefined) return;
          const target = items[nextIdx];
          if (target) {
            select(target);
            tabRefs.current[nextIdx]?.focus();
          }
        }}
      >
        {items.map((item, idx) => {
          const indivDisabled = Boolean(item.disabled);
          const itemDisabled = disabled || indivDisabled;
          const selected = item.key === active;
          const controlsId = item.content !== undefined ? `${prefix}-panel-${item.key}` : externalPanelId;
          // Whole-widget busy lock uses aria-disabled (not native HTML disabled) so the focused selected
          // tab never blurs to document.body while in-flight work settles; individual unavailable tabs keep native disabled.
          return (
            <button
              key={item.key}
              id={`${prefix}-tab-${item.key}`}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={controlsId}
              aria-disabled={itemDisabled || undefined}
              disabled={indivDisabled}
              tabIndex={selected && !indivDisabled ? 0 : -1}
              className={`wb-segmented__item${selected ? " wb-segmented__item--active" : ""}`}
              onPointerDown={(event) => {
                if (disabled) event.preventDefault();
              }}
              onMouseDown={(event) => {
                if (disabled) event.preventDefault();
              }}
              onClick={() => select(item)}
            >
              {item.label}
              {typeof item.count === "number" && (
                <span className={item.count === 0 ? "wb-segmented__count wb-segmented__count--zero" : "wb-segmented__count"}>{item.count}</span>
              )}
            </button>
          );
        })}
      </div>
      {current?.content !== undefined ? (
        <div
          role="tabpanel"
          id={`${prefix}-panel-${current.key}`}
          aria-labelledby={`${prefix}-tab-${current.key}`}
        >
          {current.content}
        </div>
      ) : null}
    </div>
  );
}
