"use client";

import { useRef, useState, type ReactNode } from "react";

export interface TabItem {
  readonly key: string;
  readonly label: string;
  readonly count?: number;
  readonly content?: ReactNode;
}

export function Tabs({
  items,
  initialKey,
  activeKey,
  onChange,
  label,
}: {
  readonly items: readonly TabItem[];
  readonly initialKey?: string;
  /** Controlled active tab key. When provided, `onChange` receives user selections. */
  readonly activeKey?: string;
  readonly onChange?: (key: string) => void;
  readonly label?: string;
}): React.ReactElement {
  const [uncontrolled, setUncontrolled] = useState(initialKey ?? items[0]?.key ?? "");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = activeKey ?? uncontrolled;
  const current = items.find((t) => t.key === active) ?? items[0];

  const select = (key: string): void => {
    if (activeKey === undefined) setUncontrolled(key);
    onChange?.(key);
  };

  return (
    <div>
      <div
        className="wb-segmented"
        role="tablist"
        aria-label={label}
        style={current?.content !== undefined ? { marginBottom: 24 } : undefined}
        onKeyDown={(event) => {
          if (!items.length) return;
          const idx = items.findIndex((t) => t.key === active);
          let nextIdx: number | null = null;
          if (event.key === "ArrowRight") nextIdx = (idx + 1) % items.length;
          else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + items.length) % items.length;
          else if (event.key === "Home") nextIdx = 0;
          else if (event.key === "End") nextIdx = items.length - 1;
          if (nextIdx === null) return;
          event.preventDefault();
          const target = items[nextIdx];
          if (target) {
            select(target.key);
            tabRefs.current[nextIdx]?.focus();
          }
        }}
      >
        {items.map((item, idx) => (
          <button
            key={item.key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={item.key === active}
            tabIndex={item.key === active ? 0 : -1}
            className={`wb-segmented__item${item.key === active ? " wb-segmented__item--active" : ""}`}
            onClick={() => select(item.key)}
          >
            {item.label}
            {typeof item.count === "number" && (
              <span className="wb-segmented__count">{item.count}</span>
            )}
          </button>
        ))}
      </div>
      {current?.content !== undefined ? <div role="tabpanel">{current.content}</div> : null}
    </div>
  );
}
