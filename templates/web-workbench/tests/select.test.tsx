/**
 * <Select> behaviour: the portaled popup and the keyboard listbox.
 *
 * fireEvent.click rather than userEvent.click for opening is deliberate: it
 * dispatches the click without focusing the button first, which is exactly what
 * Safari and Firefox on macOS do — the bug class where arrow keys go to the
 * document and the open listbox never moves. userEvent would focus on pointer
 * down and hide the defect.
 */
import { fireEvent,render,screen } from "@testing-library/react";
import { beforeAll,describe,expect,it,vi } from "vitest";
import { Select } from "../src/components/select.js";

beforeAll(() => {
  // jsdom has no layout; the component's scroll-follow only needs it to exist.
  Element.prototype.scrollIntoView = () => {};
});

const OPTIONS = [
  { value: "a", label: "第一项" },
  { value: "b", label: "第二项" },
  { value: "c", label: "第三项" },
];

const renderSelect = (onChange: (v: string) => void = () => {}) =>
  render(<Select value="a" options={OPTIONS} onChange={onChange} ariaLabel="选项" />);

const trigger = () => screen.getByRole("combobox", { name: "选项" });
const openByClick = () => fireEvent.click(trigger());

describe("keyboard", () => {

  it("BA-36 Select 可以使用方向键和 Enter 选择值并暴露 combobox 与 listbox 关联", () => {
    const onChange = vi.fn();
    renderSelect(onChange);
    expect(trigger().textContent).toContain("第一项");
    openByClick();

    const listbox = screen.getByRole("listbox", { name: "选项" });
    expect(trigger().getAttribute("aria-controls")).toBe(listbox.id);

    fireEvent.keyDown(trigger(), { key: "ArrowDown" });
    fireEvent.keyDown(trigger(), { key: "ArrowDown" });
    const active = screen.getByRole("option", { name: "第三项" });
    expect(trigger().getAttribute("aria-activedescendant")).toBe(active.id);

    fireEvent.keyDown(trigger(), { key: "ArrowUp" });
    expect(trigger().getAttribute("aria-activedescendant")).toBe(
      screen.getByRole("option", { name: "第二项" }).id,
    );

    fireEvent.keyDown(trigger(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("b");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("窄屏靠右触发器展开时将 Select 弹层水平夹紧在视口安全边界内", () => {
    const origWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    try {
      renderSelect();
      const btn = trigger();
      vi.spyOn(btn, "getBoundingClientRect").mockReturnValue({
        left: 310,
        right: 382,
        top: 80,
        bottom: 112,
        width: 72,
        height: 32,
        x: 310,
        y: 80,
        toJSON: () => ({}),
      });
      openByClick();
      const listbox = screen.getByRole("listbox", { name: "选项" });
      vi.spyOn(listbox, "getBoundingClientRect").mockReturnValue({
        left: 310,
        right: 510,
        top: 118,
        bottom: 240,
        width: 200,
        height: 122,
        x: 310,
        y: 118,
        toJSON: () => ({}),
      });
      fireEvent(window, new Event("resize"));
      const leftPx = Number.parseFloat(listbox.style.left);
      expect(leftPx).toBeGreaterThanOrEqual(8);
      expect(leftPx + 200).toBeLessThanOrEqual(390 - 8);
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: origWidth });
    }
  });

  it("caps popup maxHeight to actual available viewport space on short viewports", async () => {
    const origHeight = window.innerHeight;
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 140 });
    try {
      render(
        <Select
          ariaLabel="短视口选择"
          value="a"
          options={[{ value: "a", label: "选项甲" }, { value: "b", label: "选项乙" }]}
          onChange={() => {}}
        />,
      );
      const trigger = screen.getByRole("combobox", { name: "短视口选择" });
      trigger.getBoundingClientRect = () => ({
        left: 16, right: 160, top: 60, bottom: 92, width: 144, height: 32, x: 16, y: 60, toJSON() {},
      });
      fireEvent.click(trigger);
      const listbox = screen.getByRole("listbox", { name: "短视口选择" });
      const maxHeightPx = parseFloat(listbox.style.maxHeight);
      // Available above = 60 - 4 - 8 = 48; available below = 140 - 92 - 4 - 8 = 36 -> opens up capped at 48 (< 96).
      expect(maxHeightPx).toBeLessThanOrEqual(48);
    } finally {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: origHeight });
    }
  });
});
