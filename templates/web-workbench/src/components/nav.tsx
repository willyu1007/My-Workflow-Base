/**
 * nav.tsx — the ONLY router touchpoint in this kit.
 *
 * Framework-agnostic by default: components consume `Link`, `usePathname`,
 * `useActiveRoute`, and `useNavigate` through `WorkbenchRouterContext`.
 *
 * - Without a provider, falls back to plain `<a href>`, `window.location.pathname`,
 *   and `window.location.assign(href)` — works in static renders, unit tests, and
 *   plain browser pages with zero Next.js dependency.
 * - Next.js hosts wrap their root layout with `<NextWorkbenchRouterProvider>` from
 *   `@willyu1007/web-workbench/next`.
 * - Vite / SPA / Remix / TanStack Router hosts wrap their app root with
 *   `<WorkbenchRouterProvider adapter={...}>`.
 */
"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ComponentPropsWithRef,
  type ComponentType,
  type Context,
  type ReactElement,
  type ReactNode,
} from "react";

export type WorkbenchLinkProps = Omit<ComponentPropsWithRef<"a">, "href"> & {
  readonly href: string;
};

export interface WorkbenchRouterAdapter {
  readonly Link: ComponentType<WorkbenchLinkProps>;
  readonly usePathname: () => string;
  readonly navigate: (href: string) => void;
}

function BrowserLink({ href, ...rest }: WorkbenchLinkProps): ReactElement {
  return <a href={href} {...rest} />;
}

const noopSubscribe = (): (() => void) => () => {};
function useBrowserPathname(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => (typeof window !== "undefined" ? window.location.pathname : "/"),
    () => "/",
  );
}

const DEFAULT_ADAPTER: WorkbenchRouterAdapter = {
  Link: BrowserLink,
  usePathname: useBrowserPathname,
  navigate: (href) => {
    if (typeof window !== "undefined") window.location.assign(href);
  },
};

const ROUTER_CONTEXT_KEY = Symbol.for("@willyu1007/web-workbench/RouterContext");
type RouterContextGlobal = typeof globalThis & {
  [ROUTER_CONTEXT_KEY]?: Context<WorkbenchRouterAdapter>;
};
const RouterContext: Context<WorkbenchRouterAdapter> =
  (globalThis as RouterContextGlobal)[ROUTER_CONTEXT_KEY] ??
  ((globalThis as RouterContextGlobal)[ROUTER_CONTEXT_KEY] =
    createContext<WorkbenchRouterAdapter>(DEFAULT_ADAPTER));

/** Inject a host router (Next.js, History API SPA, React Router, etc.) into all kit components. */
export function WorkbenchRouterProvider({
  adapter,
  children,
}: {
  readonly adapter: WorkbenchRouterAdapter;
  readonly children: ReactNode;
}): ReactElement {
  return <RouterContext.Provider value={adapter}>{children}</RouterContext.Provider>;
}

/** Client-side link delegated to the active `WorkbenchRouterProvider` (or plain `<a>` fallback). */
export function Link(props: WorkbenchLinkProps): ReactElement {
  const { Link: Impl } = useContext(RouterContext);
  return <Impl {...props} />;
}

/** Raw current pathname — for shell active-route / breadcrumb derivation. */
export function usePathname(): string {
  const { usePathname: readPathname } = useContext(RouterContext);
  return readPathname();
}

/** Active-route predicate for nav highlighting (exact or path-prefix match). */
export function useActiveRoute(): (href: string) => boolean {
  const pathname = usePathname();
  return (href) => pathname === href || pathname.startsWith(`${href}/`);
}

/** Imperative navigate, e.g. whole-row click → detail. */
export function useNavigate(): (href: string) => void {
  const { navigate } = useContext(RouterContext);
  return navigate;
}
