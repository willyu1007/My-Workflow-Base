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

import { useEffect, useRef, useState } from "react";
import type { NavGroupDef, NavItemDef, ShellNav } from "../contracts/shell-nav.js";
import { AccountMenu, type AccountMenuItem } from "./account-menu.js";
import { IconChevronDown, IconGrid, IconHome, IconPlus, IconSidebar } from "./icons.js";
import { Link, usePathname } from "./nav.js";
import { SidebarCreate } from "./sidebar-create.js";

const COLLAPSE_KEY = "wb-nav-collapsed";
const LAST_ITEM_KEY = "wb-nav-last-item";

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

export function Sidebar({
  open,
  expanded,
  onToggleExpand,
  onClose,
  nav,
  badges = {},
  accountName,
  accountMenuItems,
  signOutHref,
}: {
  readonly open: boolean;
  readonly expanded: boolean;
  readonly onToggleExpand: () => void;
  readonly onClose: () => void;
  readonly nav: ShellNav;
  readonly badges?: Readonly<Record<string, number>>;
  readonly accountName: string;
  readonly accountMenuItems?: readonly AccountMenuItem[];
  readonly signOutHref?: string;
}): React.ReactElement {
  const pathname = usePathname();
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(new Set());
  const [lastByGroup, setLastByGroup] = useState<Readonly<Record<string, string>>>({});
  const [openFlyout, setOpenFlyout] = useState<string | null>(null);
  const railRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const storedGroups = loadSet(COLLAPSE_KEY);
    if (storedGroups.size > 0) setCollapsedGroups(storedGroups);
    const storedLast = loadRecord(LAST_ITEM_KEY);
    if (Object.keys(storedLast).length > 0) setLastByGroup(storedLast);
  }, []);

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

  function renderItem(item: NavItemDef, showIcons: boolean, inFlyout = false): React.ReactElement {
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
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => {
          setOpenFlyout(null);
          onClose();
        }}
        className={`wb-nav__item${active ? " wb-nav__item--active" : ""}`}
        aria-current={active ? "page" : undefined}
      >
        {!inFlyout && (showIcons || item.status) && lead(item, showIcons)}
        <span className="wb-nav__label">{item.label}</span>
        {count > 0 && <span className="wb-nav__count">{count}</span>}
      </Link>
    );
  }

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
        className={`wb-sidebar${expanded ? " wb-sidebar--expanded" : " wb-sidebar--rail"}${open ? " wb-sidebar--open" : ""}`}
        aria-label="主导航"
      >
        <div className="wb-sidebar__head">
          <button
            type="button"
            className="wb-logo-toggle"
            aria-expanded={expanded}
            aria-label={expanded ? "收起导航栏" : "展开导航栏"}
            title={expanded ? "收起导航栏" : "展开导航栏"}
            onClick={onToggleExpand}
          >
            <span className="wb-logo-toggle__mark" aria-hidden="true">
              {brandMark}
            </span>
            <span className="wb-logo-toggle__swap" aria-hidden="true">
              <IconSidebar size={17} />
            </span>
          </button>
          <span className="wb-sidebar__org">{brandName}</span>
        </div>

        {expanded ? (
          <nav className="wb-nav wb-calm-scroll">
            {(nav.home || (nav.create && nav.create.length > 0)) && (
              <>
                <div className="wb-nav__top">
                  {nav.home && (
                    <Link
                      href={nav.home.href}
                      onClick={onClose}
                      className={`wb-nav__item${homeActive ? " wb-nav__item--active" : ""}`}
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
          <nav className="wb-rail">
            {nav.home && (
              <div className="wb-rail__item">
                <Link
                  href={nav.home.href}
                  onClick={onClose}
                  className={`wb-rail__btn${homeActive ? " wb-rail__btn--active" : ""}`}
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
              const isOpen = openFlyout === groupKey;
              const glyph = group.icon ?? group.items[0]?.icon ?? <IconGrid size={17} />;

              return (
                <div
                  key={groupKey}
                  ref={(node) => {
                    railRefs.current[groupKey] = node;
                  }}
                  className={`wb-rail__item${isOpen ? " wb-rail__item--open" : ""}`}
                  onMouseEnter={() => {
                    if (multi) setOpenFlyout(groupKey);
                  }}
                  onMouseLeave={() => {
                    if (openFlyout === groupKey) setOpenFlyout(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && isOpen) {
                      e.preventDefault();
                      setOpenFlyout(null);
                      railRefs.current[groupKey]?.querySelector<HTMLElement>("a, button")?.focus();
                    } else if (e.key === "ArrowDown" && multi) {
                      e.preventDefault();
                      setOpenFlyout(groupKey);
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
                      onClick={() => {
                        setOpenFlyout(null);
                        onClose();
                      }}
                      className={`wb-rail__btn${active ? " wb-rail__btn--active" : ""}`}
                      aria-current={active ? "page" : undefined}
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

                  {multi && (
                    <div className="wb-rail__fly" role="menu" aria-label={group.label}>
                      {group.label && <div className="wb-rail__fly-head">{group.label}</div>}
                      {group.items.map((item) => renderItem(item, false, true))}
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
            {...(accountMenuItems ? { items: accountMenuItems } : {})}
            {...(signOutHref ? { signOutHref } : {})}
          />
        </div>
      </aside>
    </>
  );
}
