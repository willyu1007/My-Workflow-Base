import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { SelectionList } from "../src/components/selection-list.js";
import { CellIdentity } from "../src/components/table-cells.js";
import { Menu } from "../src/components/menu.js";
import { Sidebar } from "../src/components/sidebar.js";
import { SceneSkeleton } from "../src/components/scene-skeleton.js";
import { WorkbenchRouterProvider } from "../src/components/nav.js";

it("BA-41 selection-list focus skips disabled options and only activation selects", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  render(<SelectionList label="安排" selectedId="a" onSelect={select} empty="暂无安排" items={[
    { id: "a", title: "第一项", summary: "范围一" },
    { id: "b", title: "暂停项", disabled: true },
    { id: "c", title: "最后一项", summary: "范围三" },
  ]} />);

  await user.tab();
  expect(document.activeElement).toBe(screen.getByRole("option", { name: "第一项 范围一" }));
  await user.keyboard("{ArrowDown}");
  expect(document.activeElement).toBe(screen.getByRole("option", { name: "最后一项 范围三" }));
  expect(select).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(select).toHaveBeenCalledExactlyOnceWith("c");
  expect(screen.getByRole("option", { name: "第一项 范围一", selected: true })).toBeTruthy();
  await user.keyboard("{Home} ");
  expect(select).toHaveBeenLastCalledWith("a");
});

it("BA-43 disabling the focused option recovers focus without selecting a value", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  const props = { label: "安排", selectedId: "a", onSelect: select, empty: "暂无安排" };
  const view = render(<SelectionList {...props} items={[{ id: "a", title: "第一项" }, { id: "b", title: "第二项" }]} />);
  await user.tab();
  view.rerender(<SelectionList {...props} items={[{ id: "a", title: "第一项", disabled: true }, { id: "b", title: "第二项" }]} />);
  expect(document.activeElement).toBe(screen.getByRole("option", { name: "第二项" }));
  expect(select).not.toHaveBeenCalled();
  view.rerender(<SelectionList {...props} items={[]} />);
  expect(document.activeElement).toBe(screen.getByRole("listbox", { name: "安排" }));
  view.rerender(<SelectionList {...props} items={[{ id: "a", title: "第一项" }]} />);
  expect(document.activeElement).toBe(screen.getByRole("option", { name: "第一项" }));
  expect(select).not.toHaveBeenCalled();
});

it("SelectionList stacked layout renders two-line note summary without losing keyboard selection", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  const { container } = render(
    <SelectionList
      label="餐点安排"
      layout="stacked"
      maxVisibleRows={4}
      selectedId="a"
      onSelect={select}
      empty="暂无安排"
      items={[
        { id: "a", title: "春季基础食谱", summary: "小一班等 3 个班" },
        { id: "b", title: "过渡食谱", summary: "演示班" },
      ]}
    />,
  );
  expect(container.querySelector(".wb-selection--stacked")).toBeTruthy();
  expect(container.querySelector(".wb-selection__summary--stacked")?.textContent).toBe("小一班等 3 个班");
  await user.tab();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(select).toHaveBeenCalledExactlyOnceWith("b");
});

it("CellIdentity defaults to neutral zinc avatar tone and Menu supports pill trigger variant", async () => {
  const user = userEvent.setup();
  const onPick = vi.fn();
  const { container } = render(
    <div>
      <CellIdentity avatar="安" name="安安" />
      <CellIdentity avatar="管" avatarTone="brand" name="管理员" />
      <Menu label="修改类别" variant="pill" triggerClassName="custom-pill" trigger="未分类">
        <button type="button" role="menuitem" onClick={onPick}>托班</button>
      </Menu>
    </div>,
  );
  const avatars = container.querySelectorAll(".mt-avatar");
  expect(avatars[0]?.classList.contains("mt-avatar--neutral")).toBe(true);
  expect(avatars[1]?.classList.contains("mt-avatar--neutral")).toBe(false);
  const trigger = screen.getByRole("button", { name: "修改类别" });
  expect(trigger.classList.contains("wb-menu2__btn--pill")).toBe(true);
  expect(trigger.classList.contains("custom-pill")).toBe(true);
  await user.click(trigger);
  await user.click(screen.getByRole("menuitem", { name: "托班" }));
  expect(onPick).toHaveBeenCalledOnce();

  // Keyboard open skips aria-disabled items and focuses first enabled item; inline (portal=false) selection returns focus to trigger.
  const inlinePick = vi.fn();
  render(
    <Menu label="快捷类别" variant="pill" portal={false} trigger="未分类">
      <a href="#disabled" role="menuitem" aria-disabled="true">不可用项</a>
      <button type="button" role="menuitem" onClick={inlinePick}>小班</button>
    </Menu>,
  );
  const inlineTrigger = screen.getByRole("button", { name: "快捷类别" });
  inlineTrigger.focus();
  await user.keyboard("{Enter}");
  const item = screen.getByRole("menuitem", { name: "小班" });
  expect(document.activeElement).toBe(item);
  await user.keyboard("{Enter}");
  expect(inlinePick).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(inlineTrigger);
});

it("SceneSkeleton places loading live region outside aria-busy visual placeholder", () => {
  const { container } = render(<SceneSkeleton bar rows={3} delayReveal />);
  const status = screen.getByRole("status");
  expect(status.textContent).toBe("正在加载");
  expect(status.closest('[aria-busy="true"]')).toBeNull();
  expect(container.querySelector(".wb-scene-skeleton--delayed")?.getAttribute("aria-busy")).toBe("true");
});

it("Sidebar marks clicked local route pending immediately and delays collapsed-rail mouse flyout by 90ms", () => {
  vi.useFakeTimers();
  try {
    let currentPath = "/overview";
    const nav = {
      scenario: { current: "nurture", registered: [{ key: "nurture", name: "园所", mark: "园" }], onSwitch: vi.fn() },
      sections: [],
      home: { href: "/overview", label: "概览" },
      groups: [
        {
          label: "行政",
          items: [
            { href: "/classes", label: "班级" },
            { href: "/staff", label: "人员" },
          ],
        },
      ],
    };
    const renderSidebar = (expanded: boolean) => (
      <WorkbenchRouterProvider
        adapter={{
          Link: ({ href, onClick, ...rest }) => (
            <a
              href={href}
              {...rest}
              onClick={(e) => {
                onClick?.(e);
                e.preventDefault();
              }}
            />
          ),
          usePathname: () => currentPath,
          navigate: vi.fn(),
        }}
      >
        <Sidebar
          open={false}
          expanded={expanded}
          onToggleExpand={vi.fn()}
          onClose={vi.fn()}
          nav={nav}
          accountName="测试"
        />
      </WorkbenchRouterProvider>
    );

    const view = render(renderSidebar(true));
    const classesLink = screen.getByRole("link", { name: "班级" });
    fireEvent.click(classesLink);
    expect(classesLink.classList.contains("wb-nav__item--pending")).toBe(true);
    expect(classesLink.getAttribute("aria-current")).toBeNull();

    currentPath = "/classes";
    view.rerender(renderSidebar(true));
    expect(screen.getByRole("link", { name: "班级" }).classList.contains("wb-nav__item--pending")).toBe(false);
    expect(screen.getByRole("link", { name: "班级" }).getAttribute("aria-current")).toBe("page");

    view.rerender(renderSidebar(false));
    const railItem = screen.getByRole("link", { name: "行政" }).closest(".wb-rail__item")!;
    fireEvent.mouseEnter(railItem);
    expect(screen.queryByRole("region", { name: "行政" })).toBeNull();
    act(() => { vi.advanceTimersByTime(50); });
    fireEvent.mouseLeave(railItem);
    act(() => { vi.advanceTimersByTime(60); });
    expect(screen.queryByRole("region", { name: "行政" })).toBeNull();

    fireEvent.mouseEnter(railItem);
    act(() => { vi.advanceTimersByTime(95); });
    const flyRegion = screen.getByRole("region", { name: "行政" });
    expect(flyRegion).toBeTruthy();

    // Moving pointer from flyout back to its trigger cancels close timer.
    const flyWrap = flyRegion.closest(".wb-rail__fly-wrap")!;
    const triggerLink = screen.getByRole("link", { name: "行政" });
    fireEvent.mouseLeave(flyWrap, { relatedTarget: triggerLink });
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByRole("region", { name: "行政" })).toBeTruthy();

    // Clicking another item in the already-active collapsed group shows pending indicator on the rail button.
    fireEvent.click(screen.getByRole("link", { name: "人员" }));
    expect(triggerLink.classList.contains("wb-rail__btn--pending")).toBe(true);
    expect(triggerLink.getAttribute("aria-current")).toBe("page");
  } finally {
    vi.useRealTimers();
  }
});
