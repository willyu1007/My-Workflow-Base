import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import type { ShellNav } from "../src/contracts/shell-nav.js";
import { AppShell } from "../src/components/app-shell.js";

vi.mock("next/navigation", () => ({
  usePathname: () => "/nurture/family-care",
}));

const nav: ShellNav = {
  brand: { name: "晨光里托育园" },
  scenario: {
    current: "nurture",
    registered: [{ key: "nurture", name: "托育", mark: "育" }],
    onSwitch: () => {},
  },
  home: { label: "概览", href: "/nurture/overview" },
  groups: [
    {
      label: "家校管理",
      shortLabel: "家校",
      items: [
        { href: "/nurture/family-care", label: "家园沟通", badgeKey: "familyCare" },
        { href: "/nurture/fees", label: "缴费记录" },
      ],
    },
  ],
  sections: [{ prefix: "/nurture/overview", label: "概览", href: "/nurture/overview" }],
};

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
    },
  });
});

it("纯 Logo 按钮切换 60px 图标轨与 208px 展开树，并同步 aria-expanded", async () => {
  const user = userEvent.setup();
  render(
    <AppShell nav={nav} accountName="周慧" badges={{ familyCare: 2 }}>
      <div>内容</div>
    </AppShell>,
  );
  const toggle = screen.getByRole("button", { name: "展开导航栏" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  await user.click(toggle);
  expect(screen.getByRole("button", { name: "收起导航栏" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("link", { name: /家园沟通/ })).toBeTruthy();
  expect(window.localStorage.getItem("wb-shell-nav-expanded")).toBe("1");
});

it("中栏收起时设置 inert，并通过接缝按钮重新展开", async () => {
  const user = userEvent.setup();
  const onExpand = vi.fn();
  const { container } = render(
    <AppShell
      nav={nav}
      accountName="周慧"
      midRail={<div>中栏列表</div>}
      midRailCollapsed
      onMidRailExpand={onExpand}
    >
      <div>内容</div>
    </AppShell>,
  );
  const mid = container.querySelector(".wb-mid");
  expect(mid?.hasAttribute("inert")).toBe(true);
  await user.click(screen.getByRole("button", { name: "展开列表栏" }));
  expect(onExpand).toHaveBeenCalledOnce();
});

it("收起轨浮层仅在打开时渲染为导航区域，Escape 关闭后不重开，且账号按钮进入收起态", async () => {
  const user = userEvent.setup();
  const { container } = render(
    <AppShell nav={nav} accountName="周慧" badges={{ familyCare: 2 }}>
      <div>内容</div>
    </AppShell>,
  );
  expect(container.querySelector(".wb-rail__fly")).toBeNull();
  expect(container.querySelector(".wb-account--collapsed")).not.toBeNull();
  const groupLink = screen.getByRole("link", { name: "家校" });
  groupLink.focus();
  await user.keyboard("{ArrowDown}");
  expect(container.querySelector("nav.wb-rail__fly")).not.toBeNull();
  expect(screen.queryByRole("menu")).toBeNull();
  await user.keyboard("{Escape}");
  expect(container.querySelector(".wb-rail__fly")).toBeNull();
  expect(document.activeElement).toBe(groupLink);
});
