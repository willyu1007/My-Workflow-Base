/**
 * ScenarioSwitcher — the breadcrumb root. Switches between the account's
 * registered My-Chat scenarios. Presentational: the host injects the scenario
 * list + `onSwitch`/`onRegister`; routing and toasts stay host-side.
 *
 * Renders at the muted "path" tier (`wb-scenario__name`); the current page (last
 * crumb) is the only bold anchor. See <Breadcrumb>.
 *
 * When the account has at most one registered scenario and no `onRegister`
 * handler, collapses to a static breadcrumb root (no chevron, no popup).
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ScenarioConfig } from "../contracts/shell-nav.js";
import { IconCheck, IconChevronDown, IconPlus } from "./icons.js";
import { useSwitcherHighlight } from "./switcher-highlight.js";

const MENU_ITEM_SELECTOR = '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])';

export function ScenarioSwitcher({
  scenario,
}: {
  readonly scenario: ScenarioConfig;
}): React.ReactElement {
  const { current: currentKey, registered, onSwitch, onRegister, menuLabel = "切换工作台", highlight = false } = scenario;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<"first" | "last" | null>(null);
  const current = registered.find((s) => s.key === currentKey) ?? registered[0];
  const interactive = registered.length > 1 || Boolean(onRegister);
  const { highlighted, dismiss } = useSwitcherHighlight(highlight, registered.length > 1);

  useEffect(() => {
    if (!interactive && open) setOpen(false);
  }, [interactive, open]);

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

  if (!current) return <span className="wb-scenario" />;

  if (!interactive) {
    return (
      <div className="wb-scenario">
        <span className="wb-scenario__static">
          <span className="wb-scenario__name">{current.name}</span>
        </span>
      </div>
    );
  }

  function switchTo(key: string): void {
    dismiss();
    setOpen(false);
    if (key === currentKey) {
      triggerRef.current?.focus();
      return;
    }
    onSwitch(key);
  }

  function register(): void {
    dismiss();
    setOpen(false);
    onRegister?.();
  }

  return (
    <div className="wb-scenario" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className={`wb-scenario__btn${highlighted ? " wb-switcher--highlight" : ""}`}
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
        <span className="wb-scenario__name">{current.name}</span>
        <IconChevronDown size={13} style={{ color: "var(--mt-stone)" }} />
      </button>
      {open && (
        <div ref={popRef} className="mt-menu wb-scenario__pop" role="menu" aria-label={menuLabel}>
          <p className="wb-menu-label">{menuLabel}</p>
          {registered.map((s) => (
            <button
              key={s.key}
              type="button"
              className="mt-menu-item"
              role="menuitem"
              onClick={() => switchTo(s.key)}
              aria-current={s.key === currentKey ? "true" : undefined}
            >
              <span className="wb-scenario__mark wb-scenario__mark--sm">{s.mark}</span>
              <span className="wb-spacer">{s.name}</span>
              {s.key === currentKey && (
                <IconCheck size={14} style={{ color: "var(--mt-orange-700)" }} />
              )}
            </button>
          ))}
          {onRegister && (
            <>
              <div className="mt-menu-sep" />
              <button type="button" className="mt-menu-item" role="menuitem" onClick={register}>
                <span
                  className="wb-scenario__mark wb-scenario__mark--sm"
                  style={{ background: "var(--mt-sand-2)", color: "var(--fg-3)" }}
                >
                  <IconPlus size={14} />
                </span>
                <span className="wb-spacer">注册其他场景</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
