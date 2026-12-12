import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { AppShell } from "../src/components/app-shell.js";
import { IconPin } from "../src/components/icons.js";
import type { ShellNav } from "../src/contracts/shell-nav.js";

function makeNav(overrides: Partial<ShellNav> = {}): ShellNav {
  return {
    brand: { name: "示例工作台" },
    scenario: {
      current: "alpha",
      registered: [{ key: "alpha", name: "工作台", mark: "工" }],
      onSwitch: () => {},
    },
    identity: {
      current: { key: "admin", label: "管理员" },
    },
    home: { label: "概览", href: "/overview" },
    create: [{ href: "/new", label: "新建条目" }],
    groups: [
      {
        label: "沟通",
        items: [
          { href: "/messages", label: "收件箱", badgeKey: "inbox" },
          { href: "/staff-chat?section=messages", pinKey: "/staff-chat?section=messages", label: "内部消息" },
        ],
      },
      {
        label: "教学",
        items: [
          { href: "/staff-chat?section=reviews", pinKey: "/staff-chat?section=reviews", label: "材料审阅" },
          { href: "/soon", label: "分析", soon: true },
        ],
      },
    ],
    sections: [{ prefix: "/overview", label: "概览", href: "/overview" }],
    ...overrides,
  };
}

describe("topbarTrailing, IconPin, and Sidebar hover-to-pin", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => {
          store.clear();
        },
        key: (i: number) => [...store.keys()][i] ?? null,
        get length() {
          return store.size;
        },
      },
    });
  });

  it("renders IconPin in outline and filled variants", () => {
    const { container: outline } = render(<IconPin />);
    expect(outline.querySelector("path[fill='currentColor']")).toBeNull();
    const { container: solid } = render(<IconPin filled />);
    expect(solid.querySelector("path[fill='currentColor']")).not.toBeNull();
  });

  it("renders topbarTrailing between search/actions combo and IdentitySwitcher", () => {
    const { container } = render(
      <AppShell
        nav={makeNav()}
        accountName="周管理员"
        onSearch={() => {}}
        topbarActions={<button type="button">助手</button>}
        topbarTrailing={<button type="button" aria-label="消息提醒">铃铛</button>}
      >
        <div>内容</div>
      </AppShell>,
    );
    const topbar = container.querySelector(".wb-topbar")!;
    const children = Array.from(topbar.children);
    const comboIdx = children.findIndex((el) => el.classList.contains("wb-topbar__combo"));
    const trailingIdx = children.findIndex((el) => el.classList.contains("wb-topbar__trailing"));
    const identityIdx = children.findIndex((el) => el.classList.contains("wb-identity"));
    expect(comboIdx).toBeGreaterThan(-1);
    expect(trailingIdx).toBe(comboIdx + 1);
    expect(identityIdx).toBe(trailingIdx + 1);
    expect(screen.getByRole("button", { name: "消息提醒" })).toBeTruthy();
  });

  it("pins and unpins items in expanded mode into a text-only section, isolates by storageKey, and keeps 60px rail minimal", () => {
    const nav = makeNav({ pinning: { storageKey: "wb-test-pins:scope-a" } });
    const { container, rerender } = render(
      <AppShell nav={nav} accountName="周管理员" defaultExpanded expandedFromServer badges={{ inbox: 4 }}>
        <div>内容</div>
      </AppShell>,
    );

    // Initially no pinned section; single top divider preserved.
    expect(container.querySelector(".wb-nav__group--pinned")).toBeNull();
    expect(container.querySelectorAll(".wb-nav__div")).toHaveLength(1);
    // Disabled `soon` items are not pinnable.
    expect(screen.queryByRole("button", { name: "置顶分析" })).toBeNull();

    // Pin 收件箱 and 材料审阅
    fireEvent.click(screen.getByRole("button", { name: "置顶收件箱" }));
    fireEvent.click(screen.getByRole("button", { name: "置顶材料审阅" }));

    const pinnedGroup = container.querySelector(".wb-nav__group--pinned");
    expect(pinnedGroup).not.toBeNull();
    expect(pinnedGroup?.querySelector(".wb-nav__group-label")?.textContent).toBe("常用");
    // Text-only pinned section: zero icons inside pinned links, zero extra dividers.
    expect(pinnedGroup?.querySelector(".wb-nav__icon")).toBeNull();
    expect(container.querySelectorAll(".wb-nav__div")).toHaveLength(1);
    expect(JSON.parse(window.localStorage.getItem("wb-test-pins:scope-a") ?? "[]")).toEqual([
      "/messages",
      "/staff-chat?section=reviews",
    ]);

    // Switching scope isolates pins cleanly.
    rerender(
      <AppShell
        nav={makeNav({ pinning: { storageKey: "wb-test-pins:scope-b" } })}
        accountName="周管理员"
        defaultExpanded
        expandedFromServer
      >
        <div>内容</div>
      </AppShell>,
    );
    expect(container.querySelector(".wb-nav__group--pinned")).toBeNull();

    // Returning to scope-a restores pins, and removing a group item hides its stale pin automatically.
    rerender(
      <AppShell
        nav={makeNav({
          pinning: { storageKey: "wb-test-pins:scope-a" },
          groups: [nav.groups[0]!],
        })}
        accountName="周管理员"
        defaultExpanded
        expandedFromServer
      >
        <div>内容</div>
      </AppShell>,
    );
    const filteredPinned = container.querySelector(".wb-nav__group--pinned");
    expect(filteredPinned?.querySelectorAll(".wb-nav__row")).toHaveLength(1);

    // Unpinning from pinned section removes the section completely.
    fireEvent.click(filteredPinned!.querySelector("button.wb-nav__pin")!);
    expect(container.querySelector(".wb-nav__group--pinned")).toBeNull();

    // Collapsed 60px rail stays minimal (never renders pinned shortcuts).
    window.localStorage.setItem("wb-test-pins:scope-a", JSON.stringify(["/messages"]));
    const { container: railContainer } = render(
      <AppShell nav={nav} accountName="周管理员" defaultExpanded={false} expandedFromServer>
        <div>内容</div>
      </AppShell>,
    );
    expect(railContainer.querySelector(".wb-nav__group--pinned")).toBeNull();
    // Home + Create + 2 groups = 4 rail items.
    expect(railContainer.querySelectorAll(".wb-rail__item")).toHaveLength(4);
  });

  it("keeps pin buttons hidden until hover/focus-within and preserves row highlight on pin hover in workbench.css", () => {
    const css = readFileSync(resolve(process.cwd(), "src/styles/workbench.css"), "utf8");
    expect(css).toMatch(/\.wb-nav__pin\s*\{[^}]*opacity:\s*0;/);
    expect(css).toContain(".wb-nav__row:hover > .wb-nav__pin");
    expect(css).toContain(".wb-nav__row:focus-within > .wb-nav__pin");
    expect(css).toContain(".wb-nav__row:hover > .wb-nav__item:not(.wb-nav__item--active)");
    expect(css).toContain(".wb-nav__grouphead + .wb-nav__list--pinned");
  });
});
