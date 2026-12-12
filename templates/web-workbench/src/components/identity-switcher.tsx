/**
 * IdentitySwitcher — the topbar-right chip naming the role this session is bound
 * to. Presentational: the host injects the roles and `onSwitch`; binding and
 * routing stay host-side.
 *
 * Sits opposite the scenario switcher so the topbar reads as one identity line
 * (场景 › 页面 … 角色). A role is not a permission — the chip states which
 * viewpoint the page is rendered from, nothing more.
 */
"use client";

import type { IdentityConfig, IdentityRef } from "../contracts/shell-nav.js";
import { IconCheck, IconChevronDown } from "./icons.js";
import { Link } from "./nav.js";
import { useSwitcherMenu } from "./switcher-menu.js";

/** Label over its surface note — the shape both menu tiers use. */
function Entry({ role }: { readonly role: IdentityRef }): React.ReactElement {
  return (
    <span className="wb-spacer wb-identity__entry">
      <span>{role.label}</span>
      {role.surface && <span className="wb-identity__surface">{role.surface}</span>}
    </span>
  );
}

export function IdentitySwitcher({
  identity,
}: {
  readonly identity: IdentityConfig;
}): React.ReactElement {
  const {
    current,
    others,
    onSwitch,
    othersLabel = "该账号的其他角色",
    footerAction,
    highlight = false,
  } = identity;
  const hasOthers = Boolean(others && others.length > 0);
  const { open, setOpen, ref, triggerRef, popRef, highlighted, dismiss, trigger } =
    useSwitcherMenu(highlight, hasOthers);

  function switchTo(key: string): void {
    dismiss();
    setOpen(false);
    triggerRef.current?.focus();
    if (key === current.key) {
      return;
    }
    onSwitch?.(key);
  }

  return (
    <div className="wb-identity" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className={`wb-identity__btn${highlighted ? " wb-switcher--highlight" : ""}`}
        data-wb-highlight={highlighted ? "true" : undefined}
        {...trigger}
      >
        <span className="wb-identity__name">{current.label}</span>
        <IconChevronDown size={13} style={{ color: "var(--mt-stone)", flexShrink: 0 }} />
      </button>
      {open && (
        <div ref={popRef} className="mt-menu wb-identity__pop" role="menu" aria-label="当前角色与切换">
          <p className="wb-menu-label">当前角色</p>
          <div className="mt-menu-item wb-identity__static">
            <Entry role={current} />
            <IconCheck size={14} style={{ color: "var(--mt-orange-700)", flexShrink: 0 }} />
          </div>
          {hasOthers && others && (
            <>
              <div className="mt-menu-sep" />
              <p className="wb-menu-label">{othersLabel}</p>
              {others.map((role) =>
                onSwitch ? (
                  <button
                    key={role.key}
                    type="button"
                    className="mt-menu-item"
                    role="menuitem"
                    onClick={() => switchTo(role.key)}
                  >
                    <Entry role={role} />
                  </button>
                ) : (
                  <div key={role.key} className="mt-menu-item wb-identity__static">
                    <Entry role={role} />
                  </div>
                ),
              )}
            </>
          )}
          {footerAction && (
            <>
              <div className="mt-menu-sep" />
              {footerAction.href ? (
                <Link
                  href={footerAction.href}
                  className="mt-menu-item"
                  role="menuitem"
                  onClick={() => {
                    dismiss();
                    setOpen(false);
                  }}
                >
                  <span className="wb-spacer">{footerAction.label}</span>
                </Link>
              ) : (
                <button
                  type="button"
                  className="mt-menu-item"
                  role="menuitem"
                  onClick={() => {
                    dismiss();
                    setOpen(false);
                    footerAction.onClick?.();
                  }}
                >
                  <span className="wb-spacer">{footerAction.label}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
