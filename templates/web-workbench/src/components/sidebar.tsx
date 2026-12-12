/**
 * Sidebar — unified collapsible left navigation (60px icon rail <-> 208px group tree).
 * Driven entirely by ShellNav; carries no domain vocabulary.
 *
 * - Pure App Logo button toggles expanded/collapsed (`aria-expanded`), no corner badge.
 * - Single divider directly below `新增` (`SidebarCreate`).
 * - Collapsed 60px rail: clicking a group opens its last-visited (or first) item directly;
 *   hovering/focusing a multi-item group reveals a flyout menu (`ArrowDown` enters, `Escape` closes).
 * - Expanded 208px tree: collapsible groups, L2 elevated white active item with Plan 1 2px cobalt bar.
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import type { NavGroupDef, NavItemDef, ShellNav } from "../contracts/shell-nav.js";
import { AccountMenu, type AccountMenuItem } from "./account-menu.js";
import { IconCheck, IconChevronDown, IconGrid, IconHome, IconPin, IconPlus, IconSidebar, IconX } from "./icons.js";
import { Link, usePathname } from "./nav.js";
import { getVisibleTabbables, useModalInert } from "./overlay.js";
import { SidebarCreate } from "./sidebar-create.js";

const COLLAPSE_KEY = "wb-nav-collapsed";
const LAST_ITEM_KEY = "wb-nav-last-item";
const FLYOUT_OPEN_DELAY_MS = 90;
const PENDING_NAV_TIMEOUT_MS = 4000;

function isPlainLocalNavigation(event: ReactMouseEvent<HTMLAnchorElement>): string | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return null;
  }
  if (typeof window === "undefined") return event.currentTarget.getAttribute("href");
  try {
    const resolved = new URL(event.currentTarget.href, window.location.href);
    const current = new URL(window.location.href);
    if (resolved.origin !== current.origin) return null;
    if (resolved.pathname === current.pathname && resolved.search === current.search) return null;
    return `${current.pathname}${current.search}`;
  } catch {
    return null;
  }
}

function loadList(key: string): readonly string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const entry of parsed) {
      if (typeof entry === "string" && entry.length > 0 && !seen.has(entry)) {
        seen.add(entry);
        result.push(entry);
      }
    }
    return result;
  } catch {
    return [];
  }
}

function saveList(key: string, values: readonly string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch {
    /* storage unavailable — best-effort persistence */
  }
}

function itemPinKey(item: NavItemDef): string {
  return item.pinKey ?? item.href;
}

function loadSet(key: string): ReadonlySet<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveSet(key: string, values: ReadonlySet<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify([...values]));
  } catch {
    /* storage unavailable — best-effort persistence */
  }
}

function loadRecord(key: string): Readonly<Record<string, string>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function saveRecord(key: string, value: Readonly<Record<string, string>>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — best-effort persistence */
  }
}

function matchPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isItemActive(item: NavItemDef, pathname: string): boolean {
  return !item.soon && (item.match ?? [item.href]).some((p) => matchPrefix(pathname, p));
}

function shortGroupLabel(group: NavGroupDef): string {
  if (group.shortLabel) return group.shortLabel;
  const label = group.label ?? "";
  return label.length > 2 ? label.slice(0, 2) : label;
}

type MouseEventWithCapabilities = MouseEvent & {
  readonly sourceCapabilities?: { readonly firesTouchEvents?: boolean } | null;
};

/** True when the browser explicitly marks a compatibility MouseEvent as synthesized from touch. */
function isTouchGeneratedMouseEvent(event: MouseEvent): boolean {
  return (event as MouseEventWithCapabilities).sourceCapabilities?.firesTouchEvents === true;
}

/** True when the browser explicitly confirms a MouseEvent came from a real non-touch pointer. */
function isConfirmedRealMouseEvent(event: MouseEvent): boolean {
  return (event as MouseEventWithCapabilities).sourceCapabilities?.firesTouchEvents === false;
}

export function Sidebar({
  open,
  mobile = false,
  expanded,
  onToggleExpand,
  onClose,
  nav,
  badges = {},
  accountName,
  accountMenuItems,
  signOutHref,
  onSignOut,
}: {
  readonly open: boolean;
  readonly mobile?: boolean;
  readonly expanded: boolean;
  readonly onToggleExpand: () => void;
  readonly onClose: () => void;
  readonly nav: ShellNav;
  readonly badges?: Readonly<Record<string, number>>;
  readonly accountName: string;
  readonly accountMenuItems?: readonly AccountMenuItem[];
  readonly signOutHref?: string;
  readonly onSignOut?: () => void;
}): React.ReactElement {
  const pathname = usePathname();
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(new Set());
  const [lastByGroup, setLastByGroup] = useState<Readonly<Record<string, string>>>({});
  const [pinnedKeys, setPinnedKeys] = useState<readonly string[]>([]);
  const [openFlyout, setOpenFlyout] = useState<{ key: string; top: number; left: number } | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const railRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const flyoutWrapRef = useRef<HTMLDivElement>(null);
  const openTimerRef = useRef<number | null>(null);
  const pendingOpenKeyRef = useRef<string | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const pendingNavTimerRef = useRef<number | null>(null);
  const pendingOriginUrlRef = useRef<string | null>(null);
  const lastPointerTypeRef = useRef<string>("");
  const touchOpenAtDownRef = useRef<boolean | null>(null);
  const suppressHoverUntilRef = useRef<number>(0);
  const asideRef = useRef<HTMLElement>(null);
  const effectiveExpanded = mobile ? true : expanded;

  useModalInert(mobile && open, asideRef, { includeFloats: true });

  const cancelOpenTimer = (): void => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    pendingOpenKeyRef.current = null;
  };

  const cancelCloseTimer = (): void => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const cancelPendingNavTimer = (): void => {
    if (pendingNavTimerRef.current !== null) {
      window.clearTimeout(pendingNavTimerRef.current);
      pendingNavTimerRef.current = null;
    }
  };

  const clearPendingNav = (): void => {
    cancelPendingNavTimer();
    pendingOriginUrlRef.current = null;
    setPendingHref(null);
  };

  const markPendingNav = (event: ReactMouseEvent<HTMLAnchorElement>, href: string): void => {
    const originUrl = isPlainLocalNavigation(event);
    if (originUrl === null) return;
    cancelPendingNavTimer();
    pendingOriginUrlRef.current = originUrl;
    setPendingHref(href);
    pendingNavTimerRef.current = window.setTimeout(() => {
      pendingNavTimerRef.current = null;
      pendingOriginUrlRef.current = null;
      setPendingHref(null);
    }, PENDING_NAV_TIMEOUT_MS);
  };

  const scheduleCloseFlyout = (groupKey: string): void => {
    cancelOpenTimer();
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setOpenFlyout((cur) => (cur?.key === groupKey ? null : cur));
    }, 140);
  };

  useEffect(() => () => {
    cancelOpenTimer();
    cancelCloseTimer();
    cancelPendingNavTimer();
  }, []);

  // Clear optimistic pending nav appearance when route commits (including redirects / query-only transitions).
  useEffect(() => {
    clearPendingNav();
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref || typeof window === "undefined") return;
    const checkCommit = (): void => {
      const originUrl = pendingOriginUrlRef.current;
      const current = `${window.location.pathname}${window.location.search}`;
      if (originUrl !== null && current !== originUrl) clearPendingNav();
    };
    const interval = window.setInterval(checkCommit, 120);
    window.addEventListener("popstate", clearPendingNav);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("popstate", clearPendingNav);
    };
  }, [pendingHref]);

  useEffect(() => {
    const storedGroups = loadSet(COLLAPSE_KEY);
    if (storedGroups.size > 0) setCollapsedGroups(storedGroups);
    const storedLast = loadRecord(LAST_ITEM_KEY);
    if (Object.keys(storedLast).length > 0) setLastByGroup(storedLast);
  }, []);

  // Mobile drawer modal keyboard lifecycle: focus entry, Tab trap, Escape dismissal.
  useEffect(() => {
    if (!mobile || !open) return;
    const aside = asideRef.current;
    if (!aside) return;
    const controls = () => getVisibleTabbables(aside);
    controls()[0]?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const list = controls();
        const first = list[0];
        const last = list.at(-1);
        if (!first || !last) return;
        if (!aside.contains(document.activeElement) || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobile, open, onClose]);

  // Dismiss open collapsed-rail flyout on outside click or global Escape.
  useEffect(() => {
    if (!openFlyout) return;
    const onDown = (e: MouseEvent): void => {
      const host = railRefs.current[openFlyout.key];
      if (host && e.target instanceof Node && !host.contains(e.target)) {
        setOpenFlyout(null);
      }
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        const key = openFlyout.key;
        setOpenFlyout(null);
        railRefs.current[key]?.querySelector<HTMLElement>("a, button")?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openFlyout]);

  // Re-clamp open flyout against its actual rendered height and viewport size.
  useLayoutEffect(() => {
    if (!openFlyout) return;
    const reclamp = (): void => {
      const anchor = railRefs.current[openFlyout.key];
      const wrap = flyoutWrapRef.current;
      if (!anchor || !wrap) return;
      const anchorRect = anchor.getBoundingClientRect();
      const wrapRect = wrap.getBoundingClientRect();
      const height = wrapRect.height > 0 ? wrapRect.height : 240;
      const clampedTop = Math.max(8, Math.min(anchorRect.top - 4, window.innerHeight - height - 8));
      const clampedLeft = Math.max(0, anchorRect.right - 2);
      setOpenFlyout((cur) => {
        if (!cur || cur.key !== openFlyout.key) return cur;
        if (Math.abs(cur.top - clampedTop) < 1 && Math.abs(cur.left - clampedLeft) < 1) return cur;
        return { key: cur.key, top: clampedTop, left: clampedLeft };
      });
    };
    reclamp();
    window.addEventListener("resize", reclamp);
    return () => window.removeEventListener("resize", reclamp);
  }, [openFlyout?.key]);

  function openFlyoutFor(groupKey: string): void {
    cancelOpenTimer();
    cancelCloseTimer();
    const node = railRefs.current[groupKey];
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const maxTop = typeof window !== "undefined" ? Math.max(8, window.innerHeight - 240) : rect.top;
    setOpenFlyout({
      key: groupKey,
      top: Math.max(8, Math.min(rect.top - 4, maxTop)),
      left: Math.max(0, rect.right - 2),
    });
  }

  function scheduleOpenFlyout(groupKey: string): void {
    cancelCloseTimer();
    if (openFlyout?.key === groupKey) return;
    if (openFlyout !== null) {
      openFlyoutFor(groupKey);
      return;
    }
    if (pendingOpenKeyRef.current === groupKey && openTimerRef.current !== null) return;
    cancelOpenTimer();
    pendingOpenKeyRef.current = groupKey;
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      pendingOpenKeyRef.current = null;
      openFlyoutFor(groupKey);
    }, FLYOUT_OPEN_DELAY_MS);
  }

  // Remember the active item per group so direct-clicking a rail icon returns to the last-visited child.
  useEffect(() => {
    for (const [gi, group] of nav.groups.entries()) {
      const groupKey = group.label ?? `group-${gi}`;
      const hit = group.items.find((item) => isItemActive(item, pathname));
      if (hit) {
        setLastByGroup((prev) => {
          if (prev[groupKey] === hit.href) return prev;
          const next = { ...prev, [groupKey]: hit.href };
          saveRecord(LAST_ITEM_KEY, next);
          return next;
        });
        break;
      }
    }
  }, [nav.groups, pathname]);

  const pinningKey = nav.pinning?.storageKey ?? null;

  useEffect(() => {
    if (!pinningKey) {
      setPinnedKeys([]);
      return;
    }
    setPinnedKeys(loadList(pinningKey));
  }, [pinningKey]);

  function togglePin(key: string): void {
    if (!pinningKey) return;
    setPinnedKeys((prev) => {
      const next = prev.includes(key) ? prev.filter((entry) => entry !== key) : [...prev, key];
      saveList(pinningKey, next);
      return next;
    });
  }

  function toggleGroup(key: string): void {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      saveSet(COLLAPSE_KEY, next);
      return next;
    });
  }

  function lead(item: NavItemDef, showIcons: boolean): React.ReactElement {
    if (item.status) {
      const { tone, label, busy } = item.status;
      return (
        <span className="wb-nav__icon">
          {busy ? (
            <span
              className={`wb-nav__statusproc wb-nav__statusproc--${tone}`}
              title={label}
              aria-label={label}
            >
              <i />
              <i />
              <i />
            </span>
          ) : (
            <span
              className={`wb-nav__statusdot wb-nav__statusdot--${tone}`}
              title={label}
              aria-label={label}
            />
          )}
        </span>
      );
    }
    return <span className="wb-nav__icon">{showIcons && item.icon ? item.icon : null}</span>;
  }

  const pinnedSet = new Set(pinnedKeys);

  function renderItem(
    item: NavItemDef,
    showIcons: boolean,
    inFlyout = false,
    options?: { readonly inPinned?: boolean; readonly suppressAriaCurrent?: boolean },
  ): React.ReactElement {
    const active = isItemActive(item, pathname);
    const count = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;

    if (item.soon) {
      return (
        <button key={item.href} type="button" className="wb-nav__item" aria-disabled="true" disabled>
          {!inFlyout && showIcons && lead(item, showIcons)}
          <span className="wb-nav__label">{item.label}</span>
          <span className="wb-nav__soon">待上线</span>
        </button>
      );
    }
    const pending = !active && pendingHref === item.href;
    const pinId = itemPinKey(item);
    const pinnable = Boolean(pinningKey && !inFlyout);
    const isPinned = pinnable && pinnedSet.has(pinId);
    const inPinned = options?.inPinned === true;
    const ariaCurrent = active && !options?.suppressAriaCurrent ? "page" : undefined;

    const linkEl = (
      <Link
        key={pinnable ? undefined : item.href}
        href={item.href}
        onClick={(e) => {
          markPendingNav(e, item.href);
          cancelOpenTimer();
          setOpenFlyout(null);
          onClose();
        }}
        className={`wb-nav__item${inPinned || (!inFlyout && !showIcons && !item.status) ? " wb-nav__item--noicon" : ""}${active ? " wb-nav__item--active" : ""}${pending ? " wb-nav__item--pending" : ""}`}
        aria-current={ariaCurrent}
      >
        {!inFlyout && !inPinned && (showIcons || item.status) && lead(item, showIcons)}
        <span className="wb-nav__label">{item.label}</span>
        {count > 0 && <span className="wb-nav__count">{count}</span>}
      </Link>
    );

    if (!pinnable) return linkEl;
    const pinActionLabel = isPinned ? `取消置顶${item.label}` : `置顶${item.label}`;
    return (
      <div key={`${inPinned ? "pin:" : ""}${pinId}`} className="wb-nav__row">
        {linkEl}
        <button
          type="button"
          className={`wb-nav__pin${isPinned ? " wb-nav__pin--active" : ""}`}
          aria-pressed={isPinned}
          aria-label={pinActionLabel}
          title={isPinned ? "取消置顶" : "置顶到常用"}
          onClick={() => togglePin(pinId)}
        >
          <IconPin size={12} filled={isPinned} />
        </button>
      </div>
    );
  }

  const pinnedItems: readonly { readonly item: NavItemDef; readonly groupCollapsed: boolean }[] = (() => {
    if (!pinningKey || pinnedKeys.length === 0) return [];
    const byKey = new Map<string, { readonly item: NavItemDef; readonly groupCollapsed: boolean }>();
    for (const [gi, group] of nav.groups.entries()) {
      const groupKey = group.label ?? `group-${gi}`;
      const isCollapsed = Boolean(group.label) && collapsedGroups.has(groupKey);
      for (const item of group.items) {
        if (item.soon) continue;
        const key = itemPinKey(item);
        if (!byKey.has(key)) byKey.set(key, { item, groupCollapsed: isCollapsed });
      }
    }
    const resolved: { readonly item: NavItemDef; readonly groupCollapsed: boolean }[] = [];
    for (const key of pinnedKeys) {
      const hit = byKey.get(key);
      if (hit) resolved.push(hit);
    }
    return resolved;
  })();

  const currentScenario =
    nav.scenario.registered.find((s) => s.key === nav.scenario.current) ?? nav.scenario.registered[0];
  const brandName = nav.brand?.name ?? currentScenario?.name ?? "工作台";
  const brandMark = nav.brand?.mark ?? (
    <span className="wb-logo__glyph">{currentScenario?.mark ?? "工"}</span>
  );
  const homeActive = nav.home ? matchPrefix(pathname, nav.home.href) : false;

  return (
    <>
      {open && <div className="wb-sidebar__backdrop" onClick={onClose} aria-hidden="true" />}
      <aside
        ref={asideRef}
        className={`wb-sidebar${effectiveExpanded ? " wb-sidebar--expanded" : " wb-sidebar--rail"}${open ? " wb-sidebar--open" : ""}`}
        aria-label="主导航"
        role={mobile && open ? "dialog" : undefined}
        aria-modal={mobile && open ? true : undefined}
        aria-hidden={mobile && !open ? true : undefined}
        {...(mobile && !open ? { inert: true } : {})}
      >
        <div className="wb-sidebar__head">
          {mobile ? (
            <span className="wb-logo-toggle wb-logo-toggle--static" aria-hidden="true">
              <span className="wb-logo-toggle__mark">{brandMark}</span>
            </span>
          ) : (
            <button
              type="button"
              className="wb-logo-toggle"
              aria-expanded={effectiveExpanded}
              aria-label={effectiveExpanded ? "收起导航栏" : "展开导航栏"}
              title={effectiveExpanded ? "收起导航栏" : "展开导航栏"}
              onClick={onToggleExpand}
            >
              <span className="wb-logo-toggle__mark" aria-hidden="true">
                {brandMark}
              </span>
              <span className="wb-logo-toggle__swap" aria-hidden="true">
                <IconSidebar size={17} />
              </span>
            </button>
          )}
          <span className="wb-sidebar__org">{brandName}</span>
          {mobile && open ? (
            <button
              type="button"
              className="wb-iconbtn wb-sidebar__close"
              aria-label="关闭导航"
              onClick={onClose}
            >
              <IconX size={18} />
            </button>
          ) : null}
        </div>

        {mobile && nav.scenario.registered.length > 1 && (
          <div className="wb-sidebar__scenarios" role="group" aria-label={nav.scenario.menuLabel ?? "切换工作台"}>
            <p className="wb-sidebar__scenarios-label">{nav.scenario.menuLabel ?? "切换工作台"}</p>
            <div className="wb-sidebar__scenarios-list">
              {nav.scenario.registered.map((scenarioItem) => {
                const isCurrent = scenarioItem.key === nav.scenario.current;
                return (
                  <button
                    key={scenarioItem.key}
                    type="button"
                    className={`wb-sidebar__scenario-btn${isCurrent ? " wb-sidebar__scenario-btn--active" : ""}`}
                    aria-current={isCurrent ? "true" : undefined}
                    onClick={() => {
                      onClose();
                      if (!isCurrent) nav.scenario.onSwitch(scenarioItem.key);
                    }}
                  >
                    <span className="wb-scenario__mark wb-scenario__mark--sm">{scenarioItem.mark}</span>
                    <span className="wb-spacer wb-truncate">{scenarioItem.name}</span>
                    {isCurrent && (
                      <IconCheck size={14} style={{ color: "var(--mt-navy-500)", flexShrink: 0 }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {effectiveExpanded ? (
          <nav className="wb-nav wb-calm-scroll">
            {(nav.home || (nav.create && nav.create.length > 0)) && (
              <>
                <div className="wb-nav__top">
                  {nav.home && (
                    <Link
                      href={nav.home.href}
                      onClick={(e) => {
                        markPendingNav(e, nav.home!.href);
                        onClose();
                      }}
                      className={`wb-nav__item${homeActive ? " wb-nav__item--active" : ""}${!homeActive && pendingHref === nav.home.href ? " wb-nav__item--pending" : ""}`}
                      aria-current={homeActive ? "page" : undefined}
                    >
                      <span className="wb-nav__icon">
                        <IconHome size={16} />
                      </span>
                      <span className="wb-nav__label">{nav.home.label}</span>
                    </Link>
                  )}
                  {nav.create && nav.create.length > 0 && (
                    <SidebarCreate
                      items={nav.create}
                      {...(nav.createLabel ? { label: nav.createLabel } : {})}
                      onNavigate={onClose}
                    />
                  )}
                </div>
                <div className="wb-nav__div" role="separator" />
              </>
            )}

            <div className="wb-nav__groups">
              {pinnedItems.length > 0 && (
                <div className="wb-nav__group wb-nav__group--pinned">
                  <div className="wb-nav__grouphead">
                    <p className="wb-nav__group-label wb-nav__group-label--pinned">
                      {nav.pinning?.label ?? "常用"}
                    </p>
                  </div>
                  <div className="wb-nav__list wb-nav__list--pinned">
                    {pinnedItems.map(({ item, groupCollapsed }) =>
                      renderItem(item, false, false, {
                        inPinned: true,
                        suppressAriaCurrent: !groupCollapsed,
                      }),
                    )}
                  </div>
                </div>
              )}
              {nav.groups.map((group, gi) => {
                const groupKey = group.label ?? `group-${gi}`;
                const add = group.add;
                const showIcons = group.showIcons ?? false;
                const collapsible = Boolean(group.label);
                const isCollapsed = collapsible && collapsedGroups.has(groupKey);
                return (
                  <div
                    key={groupKey}
                    className={`wb-nav__group${isCollapsed ? " wb-nav__group--collapsed" : ""}`}
                  >
                    {(group.label || add) && (
                      <div className="wb-nav__grouphead">
                        {group.label &&
                          (collapsible ? (
                            <button
                              type="button"
                              className="wb-nav__group-label wb-nav__group-toggle"
                              aria-expanded={!isCollapsed}
                              onClick={() => toggleGroup(groupKey)}
                            >
                              <IconChevronDown size={11} className="wb-nav__group-caret" />
                              {group.label}
                            </button>
                          ) : (
                            <p className="wb-nav__group-label">{group.label}</p>
                          ))}
                        {add &&
                          (add.href ? (
                            <Link
                              href={add.href}
                              onClick={onClose}
                              className="wb-nav__add"
                              aria-label={add.label}
                              title={add.label}
                            >
                              <IconPlus size={14} />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="wb-nav__add"
                              aria-label={add.label}
                              title={add.label}
                              onClick={() => add.onClick?.()}
                            >
                              <IconPlus size={14} />
                            </button>
                          ))}
                      </div>
                    )}
                    {!isCollapsed && (
                      <div className="wb-nav__list">
                        {group.items.map((item) => renderItem(item, showIcons))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </nav>
        ) : (
          <nav className="wb-rail" onScroll={() => { cancelOpenTimer(); if (openFlyout) setOpenFlyout(null); }}>
            {nav.home && (
              <div className="wb-rail__item">
                <Link
                  href={nav.home.href}
                  onClick={(e) => {
                    markPendingNav(e, nav.home!.href);
                    onClose();
                  }}
                  className={`wb-rail__btn${homeActive ? " wb-rail__btn--active" : ""}${!homeActive && pendingHref === nav.home.href ? " wb-rail__btn--pending" : ""}`}
                  aria-current={homeActive ? "page" : undefined}
                >
                  <IconHome size={17} />
                  <span>{nav.home.label}</span>
                </Link>
              </div>
            )}
            {nav.create && nav.create.length > 0 && (
              <div className="wb-rail__item wb-rail__create">
                <SidebarCreate
                  items={nav.create}
                  placement="rail"
                  {...(nav.createLabel ? { label: nav.createLabel } : {})}
                  onNavigate={onClose}
                />
              </div>
            )}
            {(nav.home || (nav.create && nav.create.length > 0)) && (
              <div className="wb-rail__div" role="separator" />
            )}

            {nav.groups.map((group, gi) => {
              const groupKey = group.label ?? `group-${gi}`;
              const enabledItems = group.items.filter((it) => !it.soon);
              const remembered = lastByGroup[groupKey];
              const targetItem =
                enabledItems.find((it) => it.href === remembered) ?? enabledItems[0];
              const active = group.items.some((item) => isItemActive(item, pathname));
              const hasBadge = group.items.some((it) => (it.badgeKey ? (badges[it.badgeKey] ?? 0) > 0 : false));
              const multi = group.items.length > 1;
              const isOpen = openFlyout?.key === groupKey;
              const glyph = group.icon ?? group.items[0]?.icon ?? <IconGrid size={17} />;

              return (
                <div
                  key={groupKey}
                  ref={(node) => {
                    railRefs.current[groupKey] = node;
                  }}
                  className={`wb-rail__item${isOpen ? " wb-rail__item--open" : ""}`}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") {
                      suppressHoverUntilRef.current = 0;
                      if (multi) scheduleOpenFlyout(groupKey);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === "mouse") {
                      suppressHoverUntilRef.current = 0;
                      cancelOpenTimer();
                      if (openFlyout?.key === groupKey) scheduleCloseFlyout(groupKey);
                    }
                  }}
                  onMouseEnter={(e) => {
                    // Ignore compatibility mouseenter synthesized right after a touch pointerdown,
                    // while immediately honoring genuine mouse events on hybrid displays.
                    if (isTouchGeneratedMouseEvent(e.nativeEvent)) return;
                    if (isConfirmedRealMouseEvent(e.nativeEvent)) suppressHoverUntilRef.current = 0;
                    else if (Date.now() < suppressHoverUntilRef.current) return;
                    if (multi) scheduleOpenFlyout(groupKey);
                  }}
                  onMouseLeave={(e) => {
                    if (isTouchGeneratedMouseEvent(e.nativeEvent)) return;
                    if (isConfirmedRealMouseEvent(e.nativeEvent)) suppressHoverUntilRef.current = 0;
                    else if (Date.now() < suppressHoverUntilRef.current) return;
                    cancelOpenTimer();
                    if (openFlyout?.key === groupKey) scheduleCloseFlyout(groupKey);
                  }}
                  onBlur={(e) => {
                    if (isOpen && !e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setOpenFlyout(null);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && isOpen) {
                      e.preventDefault();
                      setOpenFlyout(null);
                      railRefs.current[groupKey]?.querySelector<HTMLElement>("a, button")?.focus();
                    } else if ((e.key === "ArrowDown" || e.key === "ArrowRight") && multi) {
                      e.preventDefault();
                      openFlyoutFor(groupKey);
                      requestAnimationFrame(() => {
                        railRefs.current[groupKey]
                          ?.querySelector<HTMLElement>(".wb-rail__fly a, .wb-rail__fly button:not([disabled])")
                          ?.focus();
                      });
                    }
                  }}
                >
                  {targetItem ? (
                    <Link
                      href={targetItem.href}
                      onPointerDown={(e) => {
                        lastPointerTypeRef.current = e.pointerType;
                        if (e.pointerType === "touch" || e.pointerType === "pen") {
                          touchOpenAtDownRef.current = isOpen;
                          suppressHoverUntilRef.current = Date.now() + 700;
                        } else {
                          touchOpenAtDownRef.current = null;
                        }
                      }}
                      onClick={(e) => {
                        const pointerType = lastPointerTypeRef.current;
                        const wasOpenAtDown = touchOpenAtDownRef.current;
                        lastPointerTypeRef.current = "";
                        touchOpenAtDownRef.current = null;
                        const isTouch =
                          pointerType === "touch" ||
                          pointerType === "pen" ||
                          (pointerType === "" &&
                            typeof window !== "undefined" &&
                            typeof window.matchMedia === "function" &&
                            window.matchMedia("(hover: none)").matches);
                        const openBeforeTap = wasOpenAtDown !== null ? wasOpenAtDown : isOpen;
                        if (multi && isTouch && !openBeforeTap) {
                          e.preventDefault();
                          openFlyoutFor(groupKey);
                          return;
                        }
                        markPendingNav(e, targetItem.href);
                        cancelOpenTimer();
                        setOpenFlyout(null);
                        onClose();
                      }}
                      className={`wb-rail__btn${active ? " wb-rail__btn--active" : ""}${pendingHref !== null && group.items.some((item) => item.href === pendingHref && !isItemActive(item, pathname)) ? " wb-rail__btn--pending" : ""}`}
                      aria-current={active ? "page" : undefined}
                      aria-expanded={multi ? isOpen : undefined}
                    >
                      {glyph}
                      <span>{shortGroupLabel(group)}</span>
                      {hasBadge && <span className="wb-rail__dot" aria-hidden="true" />}
                    </Link>
                  ) : (
                    <button type="button" className="wb-rail__btn" disabled aria-disabled="true">
                      {glyph}
                      <span>{shortGroupLabel(group)}</span>
                    </button>
                  )}

                  {multi && isOpen && (
                    <div
                      ref={flyoutWrapRef}
                      className="wb-rail__fly-wrap"
                      style={{ top: openFlyout.top, left: openFlyout.left }}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") {
                          suppressHoverUntilRef.current = 0;
                          cancelCloseTimer();
                        }
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === "mouse") {
                          suppressHoverUntilRef.current = 0;
                          if (e.relatedTarget instanceof Node && railRefs.current[groupKey]?.contains(e.relatedTarget)) {
                            cancelCloseTimer();
                            return;
                          }
                          scheduleCloseFlyout(groupKey);
                        }
                      }}
                      onMouseEnter={(e) => {
                        if (isTouchGeneratedMouseEvent(e.nativeEvent)) return;
                        if (isConfirmedRealMouseEvent(e.nativeEvent)) suppressHoverUntilRef.current = 0;
                        cancelCloseTimer();
                      }}
                      onMouseLeave={(e) => {
                        if (isTouchGeneratedMouseEvent(e.nativeEvent)) return;
                        if (isConfirmedRealMouseEvent(e.nativeEvent)) suppressHoverUntilRef.current = 0;
                        if (e.relatedTarget instanceof Node && railRefs.current[groupKey]?.contains(e.relatedTarget)) {
                          cancelCloseTimer();
                          return;
                        }
                        scheduleCloseFlyout(groupKey);
                      }}
                    >
                      <div className="wb-rail__fly" role="region" aria-label={group.label}>
                        {group.label && <div className="wb-rail__fly-head">{group.label}</div>}
                        {group.items.map((item) => renderItem(item, false, true))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        )}

        <div className="wb-sidebar__foot">
          <AccountMenu
            accountName={accountName}
            collapsed={!effectiveExpanded}
            {...(accountMenuItems ? { items: accountMenuItems } : {})}
            {...(signOutHref ? { signOutHref } : {})}
            {...(onSignOut ? { onSignOut } : {})}
          />
        </div>
      </aside>
    </>
  );
}
