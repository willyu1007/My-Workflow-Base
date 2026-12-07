/**
 * <Select> behaviour: the portaled popup and the keyboard listbox.
 *
 * fireEvent.click rather than userEvent.click for opening is deliberate: it
 * dispatches the click without focusing the button first, matching Safari and
 * Firefox on macOS.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Select } from "../src/components/select.js";

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

const OPTIONS = [
  { value: "a", label: "第一项" },
  { value: "b", label: "第二项" },
  { value: "c", label: "第三项" },
];

describe("keyboard", () => {
  it("BA-36 Select 可以使用方向键和 Enter 选择值并暴露 combobox 与 listbox 关联", () => {
    const onChange = vi.fn();
    render(<Select value="a" options={OPTIONS} onChange={onChange} ariaLabel="选项" />);
    const trigger = screen.getByRole("combobox", { name: "选项" });
    expect(trigger.textContent).toContain("第一项");
    fireEvent.click(trigger);

    const listbox = screen.getByRole("listbox", { name: "选项" });
    expect(trigger.getAttribute("aria-controls")).toBe(listbox.id);

    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(trigger.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { name: "第三项" }).id);

    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    expect(trigger.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { name: "第二项" }).id);

    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("b");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("supports id, size=sm, and portals inside an enclosing [popover] top-layer host", () => {
    const onChange = vi.fn();
    render(
      <div popover="auto" data-testid="popover-host">
        <label htmlFor="media-kind-select">媒体类型</label>
        <Select
          id="media-kind-select"
          size="sm"
          className="custom-select-wrap"
          value="a"
          options={OPTIONS}
          onChange={onChange}
        />
      </div>,
    );

    const trigger = screen.getByLabelText("媒体类型");
    expect(trigger.className).toContain("mt-select--sm");
    fireEvent.click(trigger);

    const listbox = screen.getByRole("listbox", { hidden: true });
    const host = screen.getByTestId("popover-host");
    expect(host.contains(listbox)).toBe(true);
    expect(listbox.getAttribute("data-placement")).toBe("bottom");

    fireEvent.click(screen.getByRole("option", { name: "第三项", hidden: true }));
    expect(onChange).toHaveBeenCalledWith("c");
  });

  it("opens safely when Element.prototype.scrollIntoView is unavailable (jsdom)", () => {
    const original = Element.prototype.scrollIntoView;
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      const onChange = vi.fn();
      render(<Select value="a" options={OPTIONS} onChange={onChange} ariaLabel="无滚动接口选项" />);
      const trigger = screen.getByRole("combobox", { name: "无滚动接口选项" });
      fireEvent.click(trigger);
      expect(screen.getByRole("listbox", { name: "无滚动接口选项" })).toBeTruthy();
      fireEvent.click(screen.getByRole("option", { name: "第二项" }));
      expect(onChange).toHaveBeenCalledWith("b");
    } finally {
      Object.defineProperty(Element.prototype, "scrollIntoView", {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });
});
