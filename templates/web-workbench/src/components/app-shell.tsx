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
import { IconChevronRight, IconList, IconMenu, IconSearch, IconX } from "./icons.js";
import { IdentitySwitcher } from "./identity-switcher.js";
import { usePathname } from "./nav.js";
import { getVisibleTabbables, useModalInert } from "./overlay.js";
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
  onSignOut,
  onSearch,
  topbarActions,
  topbarTrailing,
  midRail,
  midRailLabel = "列表栏",
  midRailReady = true,
  midRailCollapsed = false,
  onMidRailExpand,
  midRailMobileOpen,
  onMidRailMobileOpenChange,
  defaultExpanded = false,
  expandedFromServer = false,
  children,
}: {
  readonly nav: ShellNav;
  readonly accountName: string;
  readonly badges?: Readonly<Record<string, number>>;
  readonly accountMenuItems?: readonly AccountMenuItem[];
  readonly signOutHref?: string;
  readonly onSignOut?: () => void;
  readonly onSearch?: () => void;
  /** Optional right-aligned topbar utility controls paired with search (e.g. assistant trigger). */
  readonly topbarActions?: ReactNode;
  /** Optional standalone trailing topbar utility control rendered between search and IdentitySwitcher (e.g. notifications). */
  readonly topbarTrailing?: ReactNode;
  /** Optional 228px middle selection column rendered between left nav and main workspace. */
  readonly midRail?: ReactNode;
  /** Accessible label for the middle rail and its narrow-viewport drawer trigger. */
  readonly midRailLabel?: string;
  /** Whether the middle rail currently carries usable content (gates the narrow-viewport drawer trigger). */
  readonly midRailReady?: boolean;
  /** Whether `midRail` is currently collapsed (sets `inert` and reveals the seam open handle). */
  readonly midRailCollapsed?: boolean;
  /** Called when the user clicks the seam-docked `›` handle to reopen `midRail`. */
  readonly onMidRailExpand?: () => void;
  /** Optional controlled open state for the narrow-viewport (`≤920px`) middle-rail drawer. */
  readonly midRailMobileOpen?: boolean;
  readonly onMidRailMobileOpenChange?: (open: boolean) => void;
  /** Initial expanded state before client localStorage hydration. Defaults to `false` (60px rail). */
  readonly defaultExpanded?: boolean;
  /** True when `defaultExpanded` was read from a server cookie so client hydration must not snap from localStorage. */
  readonly expandedFromServer?: boolean;
  readonly children: ReactNode;
}): React.ReactElement {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [internalMidOpen, setInternalMidOpen] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [isMobile, setIsMobile] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const midBurgerRef = useRef<HTMLButtonElement>(null);
  const midRef = useRef<HTMLElement>(null);
  const midEdgeRef = useRef<HTMLButtonElement>(null);
  const prevCollapsedRef = useRef(midRailCollapsed);
  const prevMobileMidActiveRef = useRef(false);

  const mobileMidOpen = midRailMobileOpen ?? internalMidOpen;
  const setMobileMidOpen = (next: boolean): void => {
    if (midRailMobileOpen === undefined) setInternalMidOpen(next);
    onMidRailMobileOpenChange?.(next);
  };

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 920px)");
    const sync = (): void => {
      setIsMobile(mq.matches);
      if (!mq.matches) {
        setDrawerOpen(false);
        setMobileMidOpen(false);
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (isMobile && mobileMidOpen) setMobileMidOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (expandedFromServer) return;
    try {
      const stored = window.localStorage.getItem(EXPANDED_KEY);
      if (stored === "1" || stored === "0") {
        setExpanded(stored === "1");
        // Seed missing cookie once from legacy localStorage so subsequent page loads are SSR-stable.
        if (typeof document !== "undefined") {
          document.cookie = `${EXPANDED_KEY}=${stored}; path=/; max-age=31536000; samesite=lax`;
        }
      }
    } catch {
      /* storage unavailable */
    }
  }, [expandedFromServer]);

  function closeMobileDrawer(): void {
    setDrawerOpen(false);
    if (isMobile) {
      requestAnimationFrame(() => burgerRef.current?.focus());
    }
  }

  function closeMobileMid(): void {
    setMobileMidOpen(false);
  }

  const hasMid = midRail != null;
  const mobileMidActive = hasMid && midRailReady && isMobile && mobileMidOpen;
  useModalInert(mobileMidActive, midRef, { includeFloats: true });

  // Restore focus to the mobile mid-rail opener after ANY dismissal (Escape, backdrop, link, or host selection)
  // unless another modal or detail surface already claimed focus.
  useEffect(() => {
    const wasActive = prevMobileMidActiveRef.current;
    prevMobileMidActiveRef.current = mobileMidActive;
    if (!wasActive || mobileMidActive || !isMobile) return;
    requestAnimationFrame(() => {
      const active = document.activeElement;
      const displaced =
        !active ||
        active === document.body ||
        active === document.documentElement ||
        (midRef.current !== null && midRef.current.contains(active));
      if (displaced && midBurgerRef.current?.isConnected && !midBurgerRef.current.closest("[inert]")) {
        midBurgerRef.current.focus();
      }
    });
  }, [mobileMidActive, isMobile]);

  // Mobile middle-rail drawer modal focus lifecycle: focus entry, Tab trap (excluding closed <details>), Escape dismissal.
  useEffect(() => {
    if (!mobileMidActive) return;
    const aside = midRef.current;
    if (!aside) return;
    const controls = () => getVisibleTabbables(aside);
    controls()[0]?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && !e.isComposing && !e.defaultPrevented && !document.querySelector(".wb-menu2__pop")) {
        e.preventDefault();
        closeMobileMid();
        return;
      }
      if (e.key === "Tab" && !e.defaultPrevented) {
        const active = document.activeElement;
        if (
          active instanceof Element &&
          (active.closest(".wb-menu2__pop--floating") ||
            (!e.shiftKey &&
              active.getAttribute("aria-haspopup") === "menu" &&
              active.getAttribute("aria-expanded") === "true"))
        ) {
          return;
        }
        const list = controls();
        const first = list[0];
        const last = list.at(-1);
        if (!first || !last) return;
        if (!aside.contains(active) || (e.shiftKey ? active === first : active === last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileMidActive]);

  // Carry keyboard focus cleanly across desktop middle-rail collapse and reopen toggles.
  useEffect(() => {
    const prev = prevCollapsedRef.current;
    prevCollapsedRef.current = midRailCollapsed;
    if (!hasMid || isMobile || prev === midRailCollapsed) return;
    requestAnimationFrame(() => {
      if (midRailCollapsed) {
        midEdgeRef.current?.focus();
      } else {
        const aside = midRef.current;
        if (!aside) return;
        const visible = getVisibleTabbables(aside);
        const designated = aside.querySelector<HTMLElement>("[data-wb-mid-collapse]:not([disabled])");
        const target = designated && visible.includes(designated) ? designated : visible[0];
        target?.focus();
      }
    });
  }, [midRailCollapsed, hasMid, isMobile]);

  function toggleExpand(): void {
    setExpanded((prev) => {
      const next = !prev;
      const serialized = next ? "1" : "0";
      try {
        window.localStorage.setItem(EXPANDED_KEY, serialized);
      } catch {
        /* storage unavailable */
      }
      if (typeof document !== "undefined") {
        document.cookie = `${EXPANDED_KEY}=${serialized}; path=/; max-age=31536000; samesite=lax`;
      }
      return next;
    });
  }

  const shellClasses = [
    "wb-shell",
    expanded ? "wb-shell--expanded" : "wb-shell--rail",
    hasMid ? "wb-shell--with-mid" : "",
    hasMid && midRailCollapsed ? "wb-shell--mid-collapsed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const midInert = isMobile ? !mobileMidOpen : midRailCollapsed;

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
          {...(onSignOut ? { onSignOut } : {})}
        />
        {mobileMidActive && (
          <div className="wb-mid__backdrop" onClick={closeMobileMid} aria-hidden="true" />
        )}
        {hasMid && (
          <aside
            ref={midRef}
            className={`wb-mid${mobileMidActive ? " wb-mid--mobile-open" : ""}`}
            role={mobileMidActive ? "dialog" : undefined}
            aria-modal={mobileMidActive ? true : undefined}
            aria-label={midRailLabel}
            aria-hidden={midInert || (isMobile && drawerOpen) || undefined}
            {...(midInert || (isMobile && drawerOpen) ? { inert: true } : {})}
            onClick={(e) => {
              if (!isMobile || !mobileMidOpen) return;
              const link = (e.target as HTMLElement | null)?.closest("a[href]");
              if (link) setMobileMidOpen(false);
            }}
          >
            {isMobile && (
              <div className="wb-mid__mobile-head">
                <span className="wb-mid__mobile-title">{midRailLabel}</span>
                <button
                  type="button"
                  className="wb-iconbtn wb-mid__mobile-close"
                  aria-label={`关闭${midRailLabel}`}
                  onClick={closeMobileMid}
                >
                  <IconX size={16} />
                </button>
              </div>
            )}
            {midRail}
          </aside>
        )}
        {hasMid && !isMobile && midRailCollapsed && onMidRailExpand && (
          <button
            ref={midEdgeRef}
            type="button"
            className="wb-mid-edge-open"
            aria-label={`展开${midRailLabel}`}
            title={`展开${midRailLabel}`}
            onClick={onMidRailExpand}
          >
            <IconChevronRight size={13} />
          </button>
        )}
        <div className="wb-main" {...(isMobile && (drawerOpen || mobileMidOpen) ? { inert: true } : {})}>
          <header className="wb-topbar">
            <button
              ref={burgerRef}
              type="button"
              className="wb-burger"
              aria-label="打开导航"
              aria-expanded={drawerOpen}
              onClick={() => {
                setMobileMidOpen(false);
                setDrawerOpen(true);
              }}
            >
              <IconMenu size={18} />
            </button>
            {hasMid && midRailReady && (
              <button
                ref={midBurgerRef}
                type="button"
                className="wb-mid-burger"
                aria-label={`打开${midRailLabel}`}
                title={midRailLabel}
                aria-expanded={mobileMidActive}
                onClick={() => {
                  setDrawerOpen(false);
                  setMobileMidOpen(true);
                }}
              >
                <IconList size={15} />
                <span>{midRailLabel}</span>
              </button>
            )}
            <ShellCrumbs nav={nav} />
            <div className="wb-topbar__spacer" />
            {topbarActions && onSearch ? (
              <div className="wb-topbar__combo">
                {topbarActions}
                <span className="wb-topbar__combo-sep" aria-hidden="true" />
                <button
                  type="button"
                  className="wb-search-trigger"
                  aria-label="搜索或跳转"
                  title="搜索或跳转"
                  onClick={onSearch}
                >
                  <IconSearch size={14} />
                  <span className="wb-search-trigger__label">搜索</span>
                </button>
              </div>
            ) : (
              <>
                {topbarActions}
                {onSearch && (
                  <button
                    type="button"
                    className="wb-search-trigger"
                    aria-label="搜索或跳转"
                    title="搜索或跳转"
                    onClick={onSearch}
                  >
                    <IconSearch size={14} />
                    <span className="wb-search-trigger__label">搜索</span>
                  </button>
                )}
              </>
            )}
            {topbarTrailing && <div className="wb-topbar__trailing">{topbarTrailing}</div>}
            {nav.identity && <IdentitySwitcher identity={nav.identity} />}
          </header>
          <main className="wb-content wb-calm-scroll">{children}</main>
        </div>
      </div>
    </BreadcrumbProvider>
  );
}
