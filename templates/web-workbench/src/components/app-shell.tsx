/**
 * AppShell — unified 3-zone Pure Zinc workbench shell:
 * 60px/208px collapsible left navigation + optional 228px middle rail + pure main workspace.
 *
 * - Pure topbar starts directly at the breadcrumb (no back button, no middle-rail collapse chrome).
 * - Middle rail owns its own collapse trigger; when hidden it sets `inert` and shows a seam handle.
 * - Driven by one ShellNav; carries no domain vocabulary.
 */
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Crumb, ShellNav } from "../contracts/shell-nav.js";
import type { AccountMenuItem } from "./account-menu.js";
import { BreadcrumbProvider, TopbarBreadcrumb, useBreadcrumbTrail } from "./breadcrumb.js";
import { IconChevronRight, IconMenu, IconSearch } from "./icons.js";
import { IdentitySwitcher } from "./identity-switcher.js";
import { usePathname } from "./nav.js";
import { Sidebar } from "./sidebar.js";

const EXPANDED_KEY = "wb-shell-nav-expanded";

function matchPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Route → the active workflow (groups) or section crumb. */
function activeCrumb(nav: ShellNav, pathname: string): Crumb | null {
  for (const group of nav.groups) {
    for (const item of group.items) {
      if (item.soon) continue;
      const matches = item.match ?? [item.href];
      if (matches.some((p) => matchPrefix(pathname, p))) {
        return { label: item.label, href: item.href };
      }
    }
  }
  const sec = nav.sections.find((s) => matchPrefix(pathname, s.prefix));
  return sec ? { label: sec.label, href: sec.href } : null;
}

function ShellCrumbs({ nav }: { readonly nav: ShellNav }): React.ReactElement {
  const pathname = usePathname();
  const trail = useBreadcrumbTrail();
  const active = activeCrumb(nav, pathname);
  const crumbs: readonly Crumb[] = [...(active ? [active] : []), ...trail];
  return <TopbarBreadcrumb scenario={nav.scenario} trail={crumbs} />;
}

export function AppShell({
  nav,
  accountName,
  badges = {},
  accountMenuItems,
  signOutHref,
  onSearch,
  topbarActions,
  midRail,
  midRailCollapsed = false,
  onMidRailExpand,
  defaultExpanded = false,
  children,
}: {
  readonly nav: ShellNav;
  readonly accountName: string;
  readonly badges?: Readonly<Record<string, number>>;
  readonly accountMenuItems?: readonly AccountMenuItem[];
  readonly signOutHref?: string;
  readonly onSearch?: () => void;
  /** Optional right-aligned topbar utility controls (e.g. search field, assistant, notifications). */
  readonly topbarActions?: ReactNode;
  /** Optional 228px middle selection column rendered between left nav and main workspace. */
  readonly midRail?: ReactNode;
  /** Whether `midRail` is currently collapsed (sets `inert` and reveals the seam open handle). */
  readonly midRailCollapsed?: boolean;
  /** Called when the user clicks the seam-docked `›` handle to reopen `midRail`. */
  readonly onMidRailExpand?: () => void;
  /** Initial expanded state before client localStorage hydration. Defaults to `false` (60px rail). */
  readonly defaultExpanded?: boolean;
  readonly children: ReactNode;
}): React.ReactElement {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [isMobile, setIsMobile] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 920px)");
    const sync = (): void => {
      setIsMobile(mq.matches);
      if (!mq.matches) setDrawerOpen(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(EXPANDED_KEY);
      if (stored === "1") setExpanded(true);
      else if (stored === "0") setExpanded(false);
    } catch {
      /* storage unavailable */
    }
  }, []);

  function closeMobileDrawer(): void {
    setDrawerOpen(false);
    if (isMobile) {
      requestAnimationFrame(() => burgerRef.current?.focus());
    }
  }

  function toggleExpand(): void {
    setExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(EXPANDED_KEY, next ? "1" : "0");
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }

  const hasMid = midRail != null;
  const shellClasses = [
    "wb-shell",
    expanded ? "wb-shell--expanded" : "wb-shell--rail",
    hasMid ? "wb-shell--with-mid" : "",
    hasMid && midRailCollapsed ? "wb-shell--mid-collapsed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <BreadcrumbProvider>
      <div className={shellClasses}>
        <Sidebar
          open={drawerOpen}
          mobile={isMobile}
          expanded={expanded}
          onToggleExpand={toggleExpand}
          onClose={closeMobileDrawer}
          nav={nav}
          badges={badges}
          accountName={accountName}
          {...(accountMenuItems ? { accountMenuItems } : {})}
          {...(signOutHref ? { signOutHref } : {})}
        />
        {hasMid && (
          <aside
            className="wb-mid"
            aria-hidden={midRailCollapsed || (isMobile && drawerOpen) || undefined}
            {...(midRailCollapsed || (isMobile && drawerOpen) ? { inert: true } : {})}
          >
            {midRail}
          </aside>
        )}
        {hasMid && midRailCollapsed && onMidRailExpand && (
          <button
            type="button"
            className="wb-mid-edge-open"
            aria-label="展开列表栏"
            title="展开列表栏"
            onClick={onMidRailExpand}
          >
            <IconChevronRight size={13} />
          </button>
        )}
        <div className="wb-main" {...(isMobile && drawerOpen ? { inert: true } : {})}>
          <header className="wb-topbar">
            <button
              ref={burgerRef}
              type="button"
              className="wb-burger"
              aria-label="打开导航"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <IconMenu size={18} />
            </button>
            <ShellCrumbs nav={nav} />
            <div className="wb-topbar__spacer" />
            {onSearch && (
              <button
                type="button"
                className="wb-iconbtn"
                aria-label="搜索"
                title="搜索"
                onClick={onSearch}
              >
                <IconSearch size={16} />
              </button>
            )}
            {topbarActions}
            {nav.identity && <IdentitySwitcher identity={nav.identity} />}
          </header>
          <main className="wb-content wb-calm-scroll">{children}</main>
        </div>
      </div>
    </BreadcrumbProvider>
  );
}
