import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "../src/components/segmented-control.js";
import { Toggle } from "../src/components/toggle.js";

describe("Toggle & SegmentedControl sizes", () => {
  it("renders Toggle with switch semantics, size=sm class, and respects disabled", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Toggle checked={false} size="sm" ariaLabel="仅看异常" onChange={onChange} />,
    );
    const sw = screen.getByRole("switch", { name: "仅看异常" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(sw.className).toContain("wb-toggle--sm");

    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);

    rerender(<Toggle checked size="sm" disabled ariaLabel="仅看异常" onChange={onChange} />);
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(sw.className).toContain("wb-toggle--on");
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("renders SegmentedControl with size=sm modifier and roving selection", () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="出勤视图"
        size="sm"
        value="day"
        options={[
          { value: "day", label: "日出勤" },
          { value: "month", label: "月核对" },
        ]}
        onChange={onChange}
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "出勤视图" });
    expect(group.className).toContain("wb-segmented--sm");

    fireEvent.click(screen.getByRole("radio", { name: "月核对" }));
    expect(onChange).toHaveBeenCalledWith("month");
  });
});
