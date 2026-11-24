import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AccountMenu } from "../src/components/account-menu.js";
import { AppShell } from "../src/components/app-shell.js";
import {
  Link,
  WorkbenchRouterProvider,
  useActiveRoute,
  useNavigate,
  usePathname,
  type WorkbenchRouterAdapter,
} from "../src/components/nav.js";
import type { ShellNav } from "../src/contracts/shell-nav.js";

const nextMocks = vi.hoisted(() => ({
  pathname: "/education/classes" as string | null,
  push: vi.fn(),
}));

vi.mock("next/link.js", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: React.ReactNode }) => (
    <a data-next-link="true" href={href} {...rest}>{children}</a>
  ),
}));

vi.mock("next/navigation.js", () => ({
  usePathname: () => nextMocks.pathname,
  useRouter: () => ({ push: nextMocks.push }),
}));

import { NextWorkbenchRouterProvider } from "../src/next.js";

function RouterProbe() {
  const pathname = usePathname();
  const isActive = useActiveRoute();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="pathname">{pathname}</span>
      <span data-testid="active-classes">{String(isActive("/education/classes"))}</span>
      <span data-testid="active-root">{String(isActive("/"))}</span>
      <Link href="/admin/people">人员</Link>
      <button type="button" onClick={() => navigate("/admin/classes")}>去班级</button>
    </div>
  );
}

describe("WorkbenchRouterProvider", () => {
  it("falls back to plain anchor and window.location.pathname without a provider", () => {
    window.history.replaceState(null, "", "/fallback/path");
    render(<RouterProbe />);
    expect(screen.getByTestId("pathname").textContent).toBe("/fallback/path");
    expect(screen.getByRole("link", { name: "人员" }).getAttribute("href")).toBe("/admin/people");
  });

  it("delegates Link, usePathname, useActiveRoute, and useNavigate to a custom SPA adapter", async () => {
    const user = userEvent.setup();
    const navigate = vi.fn();
    const adapter: WorkbenchRouterAdapter = {
      Link: ({ href, onClick, ...rest }) => (
        <a
          data-spa-link="true"
          href={href}
          onClick={(e) => {
            onClick?.(e);
            if (!e.defaultPrevented) {
              e.preventDefault();
              navigate(href);
            }
          }}
          {...rest}
        />
      ),
      usePathname: () => "/education/classes/123",
      navigate,
    };

    render(
      <WorkbenchRouterProvider adapter={adapter}>
        <RouterProbe />
      </WorkbenchRouterProvider>,
    );

    expect(screen.getByTestId("pathname").textContent).toBe("/education/classes/123");
    expect(screen.getByTestId("active-classes").textContent).toBe("true");
    expect(screen.getByTestId("active-root").textContent).toBe("false");
    const link = screen.getByRole("link", { name: "人员" });
    expect(link.getAttribute("data-spa-link")).toBe("true");
    await user.click(link);
    expect(navigate).toHaveBeenCalledWith("/admin/people");
    await user.click(screen.getByRole("button", { name: "去班级" }));
    expect(navigate).toHaveBeenCalledWith("/admin/classes");
  });

  it("wires NextWorkbenchRouterProvider to next/link and next/navigation", async () => {
    const user = userEvent.setup();
    nextMocks.pathname = "/education/classes/9";
    nextMocks.push.mockClear();

    render(
      <NextWorkbenchRouterProvider>
        <RouterProbe />
      </NextWorkbenchRouterProvider>,
    );

    expect(screen.getByTestId("pathname").textContent).toBe("/education/classes/9");
    expect(screen.getByRole("link", { name: "人员" }).getAttribute("data-next-link")).toBe("true");
    await user.click(screen.getByRole("button", { name: "去班级" }));
    expect(nextMocks.push).toHaveBeenCalledExactlyOnceWith("/admin/classes");

    nextMocks.pathname = null;
    render(
      <NextWorkbenchRouterProvider>
        <RouterProbe />
      </NextWorkbenchRouterProvider>,
    );
    expect(screen.getAllByTestId("pathname")[1]!.textContent).toBe("/");
  });
});

describe("AccountMenu & AppShell callback-only onSignOut", () => {
  it("opens menu and invokes onSignOut button when neither items nor signOutHref are supplied", async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();

    render(<AccountMenu accountName="张老师" onSignOut={onSignOut} />);
    await user.click(screen.getByRole("button", { name: "张老师" }));
    const signOutItem = screen.getByRole("menuitem", { name: "退出登录" });
    expect(signOutItem.tagName).toBe("BUTTON");
    await user.click(signOutItem);
    expect(onSignOut).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("passes onSignOut through AppShell to the sidebar account menu", async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();
    const nav: ShellNav = {
      brand: { name: "星光美育" },
      scenario: {
        current: "littlepages",
        registered: [{ key: "littlepages", name: "小小页", mark: "页" }],
        onSwitch: () => {},
      },
      groups: [
        {
          label: "教务管理",
          shortLabel: "管理",
          items: [{ href: "/admin/packages", label: "课程包" }],
        },
      ],
      sections: [{ prefix: "/admin", label: "课程包", href: "/admin/packages" }],
    };

    render(
      <WorkbenchRouterProvider
        adapter={{
          Link: ({ href, ...rest }) => <a href={href} {...rest} />,
          usePathname: () => "/admin/packages",
          navigate: () => {},
        }}
      >
        <AppShell nav={nav} accountName="张老师" defaultExpanded onSignOut={onSignOut}>
          <div>工作区</div>
        </AppShell>
      </WorkbenchRouterProvider>,
    );

    await user.click(screen.getByRole("button", { name: "张老师" }));
    await user.click(screen.getByRole("menuitem", { name: "退出登录" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});
