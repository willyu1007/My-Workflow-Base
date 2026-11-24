import { useState, type ReactNode } from "react";
import { act, fireEvent, render as rtlRender, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import type { ShellNav } from "../src/contracts/shell-nav.js";
import { AppShell } from "../src/components/app-shell.js";
import { Menu } from "../src/components/menu.js";
import { WorkbenchRouterProvider, type WorkbenchRouterAdapter } from "../src/components/nav.js";

const testAdapter: WorkbenchRouterAdapter = {
  Link: ({ href, ...rest }) => <a href={href} {...rest} />,
  usePathname: () => "/nurture/family-care",
  navigate: () => {},
};

function render(ui: ReactNode) {
  return rtlRender(<WorkbenchRouterProvider adapter={testAdapter}>{ui}</WorkbenchRouterProvider>);
}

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

it("收起轨浮层仅在打开时渲染为 region（无嵌套 nav），Escape 关闭后不重开，且账号按钮内建可见头像", async () => {
  const user = userEvent.setup();
  const { container } = render(
    <AppShell
      nav={{ ...nav, create: [{ href: "/nurture/queue/new", label: "登记新意向" }] }}
      accountName="周慧"
      badges={{ familyCare: 2 }}
    >
      <div>内容</div>
    </AppShell>,
  );
  expect(container.querySelector(".wb-rail__fly")).toBeNull();
  expect(container.querySelector(".wb-account--collapsed")).not.toBeNull();
  expect(container.querySelector(".wb-account__avatar")?.textContent).toBe("周");

  // Collapsed rail SidebarCreate portals to document.body so .wb-rail overflow never clips it,
  // and Tab / ArrowDown enters the portaled options next in keyboard order.
  const createBtn = screen.getByRole("button", { name: "新增" });
  createBtn.focus();
  await user.keyboard("{Enter}");
  const createMenu = screen.getByRole("menu", { name: "新增" });
  expect(createMenu.parentElement).toBe(document.body);
  await user.keyboard("{Tab}");
  expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "登记新意向" }));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu", { name: "新增" })).toBeNull();
  expect(document.activeElement).toBe(createBtn);

  const groupLink = screen.getByRole("link", { name: "家校" });
  groupLink.focus();
  await user.keyboard("{ArrowDown}");
  const flyout = container.querySelector(".wb-rail__fly");
  expect(flyout?.getAttribute("role")).toBe("region");
  expect(flyout?.tagName).toBe("DIV");
  expect(screen.queryByRole("menu")).toBeNull();
  await user.keyboard("{Escape}");
  expect(container.querySelector(".wb-rail__fly")).toBeNull();
  expect(document.activeElement).toBe(groupLink);
});

it("移动端（<=920px）中栏通过顶栏按钮以抽屉形式打开并隔离外部浮层", async () => {
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("920px"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
  try {
    const user = userEvent.setup();
    render(
      <>
        <AppShell
          nav={nav}
          accountName="周慧"
          midRail={
            <div>
              <a href="/nurture/family-care?child=1">麦麦</a>
              <details>
                <summary>其余 2 人 · 无待办</summary>
                <a href="/nurture/family-care?child=2">安安</a>
              </details>
            </div>
          }
          midRailLabel="孩子列表"
        >
          <div>主内容</div>
        </AppShell>
        <div data-wb-float="true"><button type="button">助手按钮</button></div>
      </>,
    );
    const openBtn = screen.getByRole("button", { name: "打开孩子列表" });
    const floatBtn = screen.getByRole("button", { name: "助手按钮" });
    expect(floatBtn.closest("[inert]")).toBeNull();
    await user.click(openBtn);
    const dialog = screen.getByRole("dialog", { name: "孩子列表" });
    expect(dialog).toBeTruthy();
    expect(floatBtn.closest("[inert]")).not.toBeNull();
    // Tab from the folded <details><summary> must wrap back to the drawer close button, never escape to body.
    const summary = screen.getByText("其余 2 人 · 无待办");
    summary.focus();
    await user.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "关闭孩子列表" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "孩子列表" })).toBeNull();
    expect(floatBtn.closest("[inert]")).toBeNull();
  } finally {
    window.matchMedia = originalMatchMedia;
  }
});

it("混合触控屏上触控打开浮层后，真实鼠标移出会立即安排关闭", () => {
  vi.useFakeTimers();
  try {
    render(
      <AppShell nav={nav} accountName="周慧">
        <div>内容</div>
      </AppShell>,
    );
    const groupLink = screen.getByRole("link", { name: "家校" });
    const railItem = groupLink.closest(".wb-rail__item");
    expect(railItem).toBeTruthy();

    fireEvent.pointerDown(groupLink, { pointerType: "touch" });
    fireEvent.click(groupLink);
    expect(screen.getByRole("region", { name: "家校管理" })).toBeTruthy();

    // Compatibility mouseleave from touch is ignored; genuine mouse leave immediately schedules close.
    const synthLeave = new MouseEvent("mouseout", { bubbles: true });
    Object.defineProperty(synthLeave, "sourceCapabilities", { value: { firesTouchEvents: true } });
    fireEvent(railItem!, synthLeave);
    act(() => { vi.advanceTimersByTime(150); });
    expect(screen.getByRole("region", { name: "家校管理" })).toBeTruthy();

    fireEvent.pointerLeave(railItem!, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(150); });
    expect(screen.queryByRole("region", { name: "家校管理" })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it("expandedFromServer=true 时沿用服务端 Cookie 初始态，切换时同步写入 Cookie", async () => {
  const user = userEvent.setup();
  window.localStorage.setItem("wb-shell-nav-expanded", "1");
  render(
    <AppShell nav={nav} accountName="周慧" defaultExpanded={false} expandedFromServer>
      <div>内容</div>
    </AppShell>,
  );
  // Server-supplied defaultExpanded=false must not snap to localStorage="1" during hydration.
  const toggle = screen.getByRole("button", { name: "展开导航栏" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("button", { name: "关闭导航" })).toBeNull();
  await user.click(toggle);
  expect(document.cookie).toContain("wb-shell-nav-expanded=1");
  expect(screen.queryByRole("button", { name: "关闭导航" })).toBeNull();
});

it("移动端抽屉展开时才挂载关闭导航按钮，桌面端不渲染死关闭按钮", async () => {
  const user = userEvent.setup();
  const origMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("920px"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  try {
    render(
      <AppShell nav={nav} accountName="周慧">
        <div>内容</div>
      </AppShell>,
    );
    expect(screen.queryByRole("button", { name: "关闭导航" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "打开导航" }));
    const closeButtons = screen.getAllByRole("button", { name: "关闭导航" });
    expect(closeButtons).toHaveLength(1);
    await user.click(closeButtons[0]!);
    expect(screen.queryByRole("button", { name: "关闭导航" })).toBeNull();
  } finally {
    window.matchMedia = origMatchMedia;
  }
});

it("顶栏搜索按钮只展示清晰文字与图标，不暴露快捷键角标", async () => {
  const user = userEvent.setup();
  const onSearch = vi.fn();
  const { container } = render(
    <AppShell nav={nav} accountName="周慧" onSearch={onSearch}>
      <div>内容</div>
    </AppShell>,
  );
  const trigger = screen.getByRole("button", { name: "搜索或跳转" });
  expect(trigger.textContent).toBe("搜索");
  expect(container.querySelector("kbd")).toBeNull();
  await user.click(trigger);
  expect(onSearch).toHaveBeenCalledOnce();
});

it("同时提供 topbarActions 与 onSearch 时合入同一组合胶囊，动作在左、搜索在右", async () => {
  const user = userEvent.setup();
  const onSearch = vi.fn();
  const onAssistant = vi.fn();
  const { container } = render(
    <AppShell
      nav={nav}
      accountName="周慧"
      onSearch={onSearch}
      topbarActions={
        <button type="button" className="wb-topbar__pill-btn" aria-label="工作台助手" onClick={onAssistant}>
          AI
        </button>
      }
    >
      <div>内容</div>
    </AppShell>,
  );
  const combo = container.querySelector(".wb-topbar__combo");
  expect(combo).not.toBeNull();
  const buttons = combo!.querySelectorAll("button");
  expect(buttons).toHaveLength(2);
  expect(buttons[0]!.getAttribute("aria-label")).toBe("工作台助手");
  expect(buttons[1]!.getAttribute("aria-label")).toBe("搜索或跳转");
  expect(combo!.querySelector(".wb-topbar__combo-sep")).not.toBeNull();
  await user.click(buttons[0]!);
  expect(onAssistant).toHaveBeenCalledOnce();
  await user.click(buttons[1]!);
  expect(onSearch).toHaveBeenCalledOnce();
});

it("移动端 midRail 抽屉内的默认 portal 菜单不被 inert 锁定，且 Escape 先关菜单不关抽屉", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const origMatchMedia = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: query.includes("max-width: 920px"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  try {
    function MobileMidHarness() {
      const [midOpen, setMidOpen] = useState(true);
      return (
        <AppShell
          nav={nav}
          accountName="周慧"
          midRailLabel="餐点安排"
          midRailReady
          midRailMobileOpen={midOpen}
          onMidRailMobileOpenChange={setMidOpen}
          midRail={
            <Menu label="班型筛选" trigger="全部班型">
              <button type="button" role="menuitem" onClick={onSelect}>小班</button>
            </Menu>
          }
        >
          <div>内容</div>
        </AppShell>
      );
    }
    render(<MobileMidHarness />);
    const trigger = screen.getByRole("button", { name: "班型筛选" });
    await user.click(trigger);
    const menu = screen.getByRole("menu", { name: "班型筛选" });
    expect(menu.hasAttribute("inert")).toBe(false);
    expect(menu.closest("[inert]")).toBeNull();

    // Escape closes only the menu, leaving mobile midRail open.
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("dialog", { name: "餐点安排" })).toBeTruthy();

    // Reopen and click item.
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "小班" }));
    expect(onSelect).toHaveBeenCalledOnce();
  } finally {
    window.matchMedia = origMatchMedia;
  }
});
