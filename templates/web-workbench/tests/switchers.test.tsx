import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdentitySwitcher } from "../src/components/identity-switcher.js";
import { ScenarioSwitcher } from "../src/components/scenario-switcher.js";
import { Sidebar } from "../src/components/sidebar.js";
import { SWITCHER_HIGHLIGHT_MS } from "../src/components/switcher-highlight.js";
import type { ScenarioConfig, ShellNav } from "../src/contracts/shell-nav.js";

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
  expect(screen.queryByRole("menu")).toBeNull();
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

const one = [{ key: "current", name: "场景甲", mark: "甲" }];
const both = [...one, { key: "other", name: "场景乙", mark: "乙" }];

function scenario(registered: ScenarioConfig["registered"], onSwitch = vi.fn(), highlight = false): ScenarioConfig {
  return { current: "current", registered, onSwitch, highlight };
}

describe("ScenarioSwitcher", () => {
  it("selects another scenario from the keyboard-opened menu", () => {
    const onSwitch = vi.fn();
    render(<ScenarioSwitcher scenario={scenario(both, onSwitch)} />);
    const trigger = screen.getByRole("button", { name: "场景甲" });
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const items = screen.getAllByRole("menuitem");
    expect(items).toHaveLength(2);
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.click(screen.getByRole("menuitem", { name: /场景乙/ }));
    expect(onSwitch).toHaveBeenCalledWith("other");
  });

  it("changes from a static breadcrumb to a switcher and highlights only once", () => {
    vi.useFakeTimers();
    const onSwitch = vi.fn();
    const { container, rerender } = render(<ScenarioSwitcher scenario={scenario(one, onSwitch, true)} />);
    expect(screen.getByText("场景甲")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector(".wb-scenario__static")).toBeTruthy();
    expect(container.querySelector("[data-wb-highlight='true']")).toBeNull();

    rerender(<ScenarioSwitcher scenario={scenario(both, onSwitch, true)} />);
    const trigger = screen.getByRole("button", { name: "场景甲" });
    expect(trigger.dataset.wbHighlight).toBe("true");
    expect(trigger.className).toContain("wb-switcher--highlight");

    act(() => { vi.advanceTimersByTime(SWITCHER_HIGHLIGHT_MS); });
    expect(trigger.dataset.wbHighlight).toBeUndefined();
    rerender(<ScenarioSwitcher scenario={scenario(both, onSwitch, true)} />);
    expect(trigger.dataset.wbHighlight).toBeUndefined();
  });

  it("dismisses highlight immediately on early pointerdown", () => {
    vi.useFakeTimers();
    render(<ScenarioSwitcher scenario={scenario(both, vi.fn(), true)} />);
    const trigger = screen.getByRole("button", { name: "场景甲" });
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
  function openDrawer(config: ScenarioConfig) {
    const onClose = vi.fn();
    const nav: ShellNav = {
      scenario: config,
      groups: [{ label: "业务", items: [{ href: "/a", label: "概览" }] }],
      sections: [],
    };
    render(<Sidebar open mobile expanded onToggleExpand={vi.fn()} onClose={onClose} nav={nav} accountName="示例账号" />);
    return onClose;
  }

  it("renders a compact scenario switcher inside the mobile drawer when multiple scenarios exist", () => {
    const onSwitch = vi.fn();
    const onClose = openDrawer(scenario(both, onSwitch));
    expect(screen.getByRole("group", { name: "切换工作台" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /场景乙/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSwitch).toHaveBeenCalledWith("other");
  });

  it("omits the mobile drawer scenario switcher when only one scenario is registered", () => {
    openDrawer(scenario(one));
    expect(screen.queryByRole("group", { name: "切换工作台" })).toBeNull();
  });
});
