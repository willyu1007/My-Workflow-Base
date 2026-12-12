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

import { useEffect } from "react";
import type { ScenarioConfig } from "../contracts/shell-nav.js";
import { IconCheck, IconChevronDown, IconPlus } from "./icons.js";
import { useSwitcherMenu } from "./switcher-menu.js";

export function ScenarioSwitcher({
  scenario,
}: {
  readonly scenario: ScenarioConfig;
}): React.ReactElement {
  const { current: currentKey, registered, onSwitch, onRegister, menuLabel = "切换工作台", highlight = false } = scenario;
  const current = registered.find((s) => s.key === currentKey) ?? registered[0];
  const interactive = registered.length > 1 || Boolean(onRegister);
  const { open, setOpen, ref, triggerRef, popRef, highlighted, dismiss, trigger } =
    useSwitcherMenu(highlight, registered.length > 1);

  useEffect(() => {
    if (!interactive && open) setOpen(false);
  }, [interactive, open, setOpen]);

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
        {...trigger}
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
