import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdentitySwitcher } from "../src/components/identity-switcher.js";
import { ScenarioSwitcher } from "../src/components/scenario-switcher.js";
import { Sidebar } from "../src/components/sidebar.js";
import { SWITCHER_HIGHLIGHT_MS } from "../src/components/switcher-highlight.js";
import type { ShellNav } from "../src/contracts/shell-nav.js";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each(["scenario", "identity"])("keeps %s keyboard focus and document listeners local to the open menu", kind => {
  const onSwitch = vi.fn();
  const { unmount } = render(kind === "scenario" ? (
    <ScenarioSwitcher scenario={{ current: "a", registered: [
      { key: "a", name: "甲", mark: "甲" }, { key: "b", name: "乙", mark: "乙" },
    ], onSwitch }} />
  ) : (
    <IdentitySwitcher identity={{ current: { key: "a", label: "甲" }, others: [
      { key: "b", label: "乙" }, { key: "c", label: "丙" },
    ], onSwitch }} />
  ));
  const trigger = screen.getByRole("button");
  const add = vi.spyOn(document, "addEventListener");
  const remove = vi.spyOn(document, "removeEventListener");
  fireEvent.keyDown(trigger, { key: "End" });
  const items = screen.getAllByRole("menuitem");
  expect(document.activeElement).toBe(items.at(-1));
  fireEvent.keyDown(document, { key: "ArrowDown" });
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(document, { key: "Escape", isComposing: true });
  expect(screen.getByRole("menu")).toBeTruthy();
  expect(fireEvent.keyDown(document, { key: "Tab" })).toBe(true);
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.click(trigger);
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.keyDown(trigger, { key: "Home" });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(trigger);
  unmount();
  for (const name of ["keydown", "mousedown"]) {
    const listeners = (spy: typeof add | typeof remove) =>
      spy.mock.calls.filter(([event]) => name === event).map(([, handler]) => handler);
    expect(listeners(add)).toHaveLength(4);
    expect(listeners(remove)).toEqual(listeners(add));
  }
  expect(onSwitch).not.toHaveBeenCalled();
});

describe("ScenarioSwitcher", () => {
  it("collapses to a static breadcrumb root with no button or highlight when only one scenario is registered", () => {
    const onSwitch = vi.fn();
    const { container } = render(
      <ScenarioSwitcher
        scenario={{
          current: "nurture",
          registered: [{ key: "nurture", name: "托育", mark: "育" }],
          onSwitch,
          highlight: true,
        }}
      />,
    );
    expect(screen.getByText("托育")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector(".wb-scenario__static")).toBeTruthy();
    expect(container.querySelector("[data-wb-highlight='true']")).toBeNull();
  });

  it("renders a dropdown menu, supports keyboard navigation, and restores focus on Escape", () => {
    const onSwitch = vi.fn();
    render(
      <ScenarioSwitcher
        scenario={{
          current: "nurture",
          registered: [
            { key: "nurture", name: "托育", mark: "育" },
            { key: "platform", name: "平台管理", mark: "管" },
          ],
          onSwitch,
        }}
      />,
    );
    const trigger = screen.getByRole("button", { name: "托育" });
    fireEvent.keyDown(trigger, { key: "ArrowDown" });

    const items = screen.getAllByRole("menuitem");
    expect(items).toHaveLength(2);
    expect(document.activeElement).toBe(items[0]);

    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: /平台管理/ }));
    expect(onSwitch).toHaveBeenCalledWith("platform");
  });

  it("triggers a one-shot 2s highlight fade-out, clears early on pointerdown, and supports async hydration", () => {
    vi.useFakeTimers();
    const onSwitch = vi.fn();
    const { rerender } = render(
      <ScenarioSwitcher
        scenario={{
          current: "nurture",
          registered: [{ key: "nurture", name: "托育", mark: "育" }],
          onSwitch,
          highlight: true,
        }}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();

    // Async switcher fetch resolves with 2 registered scenarios while highlight is still true.
    rerender(
      <ScenarioSwitcher
        scenario={{
          current: "nurture",
          registered: [
            { key: "nurture", name: "托育", mark: "育" },
            { key: "platform", name: "平台管理", mark: "管" },
          ],
          onSwitch,
          highlight: true,
        }}
      />,
    );
    const trigger = screen.getByRole("button", { name: "托育" });
    expect(trigger.dataset.wbHighlight).toBe("true");
    expect(trigger.className).toContain("wb-switcher--highlight");

    act(() => {
      vi.advanceTimersByTime(SWITCHER_HIGHLIGHT_MS);
    });
    expect(trigger.dataset.wbHighlight).toBeUndefined();

    // Re-rendering with highlight still true must not replay the highlight.
    rerender(
      <ScenarioSwitcher
        scenario={{
          current: "nurture",
          registered: [
            { key: "nurture", name: "托育", mark: "育" },
            { key: "platform", name: "平台管理", mark: "管" },
          ],
          onSwitch,
          highlight: true,
        }}
      />,
    );
    expect(trigger.dataset.wbHighlight).toBeUndefined();
  });

  it("dismisses highlight immediately on early pointerdown", () => {
    vi.useFakeTimers();
    render(
      <ScenarioSwitcher
        scenario={{
          current: "nurture",
          registered: [
            { key: "nurture", name: "托育", mark: "育" },
            { key: "platform", name: "平台管理", mark: "管" },
          ],
          onSwitch: vi.fn(),
          highlight: true,
        }}
      />,
    );
    const trigger = screen.getByRole("button", { name: "托育" });
    expect(trigger.dataset.wbHighlight).toBe("true");
    fireEvent.pointerDown(trigger);
    expect(trigger.dataset.wbHighlight).toBeUndefined();
  });
});

describe("IdentitySwitcher", () => {
  it("highlights only when others exist, switches roles, and renders optional footerAction", () => {
    vi.useFakeTimers();
    const onSwitch = vi.fn();
    const onFooter = vi.fn();
    const { rerender } = render(
      <IdentitySwitcher
        identity={{
          current: { key: "r1", label: "机构管理员", surface: "阳光园" },
          others: [],
          onSwitch,
          highlight: true,
        }}
      />,
    );
    const trigger = screen.getByRole("button", { name: "机构管理员" });
    expect(trigger.dataset.wbHighlight).toBeUndefined();

    rerender(
      <IdentitySwitcher
        identity={{
          current: { key: "r1", label: "机构管理员", surface: "阳光园" },
          others: [{ key: "r2", label: "机构管理员", surface: "星辰园" }],
          othersLabel: "切换园区与职务",
          footerAction: { label: "待开通园区（1）", onClick: onFooter },
          onSwitch,
          highlight: true,
        }}
      />,
    );
    expect(trigger.dataset.wbHighlight).toBe("true");
    fireEvent.click(trigger);
    expect(trigger.dataset.wbHighlight).toBeUndefined();
    expect(screen.getByText("切换园区与职务")).toBeTruthy();

    fireEvent.click(screen.getByRole("menuitem", { name: /星辰园/ }));
    expect(onSwitch).toHaveBeenCalledWith("r2");

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "待开通园区（1）" }));
    expect(onFooter).toHaveBeenCalledTimes(1);
  });
});

describe("Sidebar mobile scenario switcher", () => {
  const baseNav: ShellNav = {
    scenario: {
      current: "nurture",
      registered: [
        { key: "nurture", name: "托育", mark: "育" },
        { key: "platform", name: "平台管理", mark: "管" },
      ],
      onSwitch: vi.fn(),
    },
    groups: [{ label: "业务", items: [{ href: "/a", label: "概览" }] }],
    sections: [],
  };

  it("renders a compact scenario switcher inside the mobile drawer when multiple scenarios exist", () => {
    const onSwitch = vi.fn();
    const onClose = vi.fn();
    render(
      <Sidebar
        open
        mobile
        expanded
        onToggleExpand={vi.fn()}
        onClose={onClose}
        nav={{ ...baseNav, scenario: { ...baseNav.scenario, onSwitch } }}
        accountName="王园长"
      />,
    );
    expect(screen.getByRole("group", { name: "切换工作台" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /平台管理/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSwitch).toHaveBeenCalledWith("platform");
  });

  it("omits the mobile drawer scenario switcher when only one scenario is registered", () => {
    render(
      <Sidebar
        open
        mobile
        expanded
        onToggleExpand={vi.fn()}
        onClose={vi.fn()}
        nav={{
          ...baseNav,
          scenario: {
            current: "nurture",
            registered: [{ key: "nurture", name: "托育", mark: "育" }],
            onSwitch: vi.fn(),
          },
        }}
        accountName="王园长"
      />,
    );
    expect(screen.queryByRole("group", { name: "切换工作台" })).toBeNull();
  });
});
