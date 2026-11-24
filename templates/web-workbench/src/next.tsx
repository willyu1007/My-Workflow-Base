/**
 * `@willyu1007/web-workbench/next` — Next.js App Router adapter.
 *
 * Mount `<NextWorkbenchRouterProvider>` once in your root `app/layout.tsx`
 * wrapping `{children}` so every kit `<Link>`, `usePathname`, and `useNavigate`
 * delegates to `next/link` and `next/navigation`.
 */
"use client";

import NextLink from "next/link.js";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation.js";
import { useMemo, useRef, type ReactElement, type ReactNode } from "react";
import {
  WorkbenchRouterProvider,
  type WorkbenchLinkProps,
  type WorkbenchRouterAdapter,
} from "./components/nav.js";

function NextWorkbenchLink({
  href,
  onClick,
  onMouseEnter,
  onTouchStart,
  ...rest
}: WorkbenchLinkProps): ReactElement {
  return (
    <NextLink
      href={href}
      {...(onClick ? { onClick } : {})}
      {...(onMouseEnter ? { onMouseEnter } : {})}
      {...(onTouchStart ? { onTouchStart } : {})}
      {...rest}
    />
  );
}

function useSafeNextPathname(): string {
  return useNextPathname() ?? "/";
}

export function NextWorkbenchRouterProvider({
  children,
}: {
  readonly children: ReactNode;
}): ReactElement {
  const router = useNextRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const adapter = useMemo<WorkbenchRouterAdapter>(
    () => ({
      Link: NextWorkbenchLink,
      usePathname: useSafeNextPathname,
      navigate: (href) => routerRef.current.push(href),
    }),
    [],
  );

  return <WorkbenchRouterProvider adapter={adapter}>{children}</WorkbenchRouterProvider>;
}
