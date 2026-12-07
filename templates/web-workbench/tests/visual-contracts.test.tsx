import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IconSearch } from "../src/components/icons.js";
import { ListView } from "../src/components/list-view.js";
import { Menu } from "../src/components/menu.js";

describe("visual & interaction contracts", () => {
  it("renders IconSearch with canonical Lucide 24x24 lens and handle geometry", () => {
    const { container } = render(<IconSearch />);
    const circle = container.querySelector("circle");
    const path = container.querySelector("path");
    expect(circle?.getAttribute("cx")).toBe("11");
    expect(circle?.getAttribute("cy")).toBe("11");
    expect(circle?.getAttribute("r")).toBe("8");
    expect(path?.getAttribute("d")).toBe("m21 21-4.35-4.35");
  });

  it("renders ListView filter counts with wb-num instead of wb-mono", () => {
    const { container } = render(
      <ListView
        items={[{ id: "1", status: "open" }, { id: "2", status: "closed" }]}
        filters={[
          { key: "all", label: "全部" },
          { key: "open", label: "进行中", predicate: (row) => row.status === "open" },
        ]}
        empty={{ title: "暂无数据" }}
        present={(rows) => <div>{rows.length}</div>}
      />,
    );
    expect(container.querySelector(".wb-num")?.textContent).toBe("2");
    expect(container.querySelector(".wb-mono")).toBeNull();
  });

  it("updates Menu sliding indicator custom properties on item hover and clears on mouse leave", () => {
    render(
      <Menu label="更多操作" trigger="更多" portal={false}>
        <button type="button" role="menuitem" className="mt-menu-item">第一项</button>
        <button type="button" role="menuitem" className="mt-menu-item">第二项</button>
      </Menu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "更多操作" }), { detail: 1 });
    const menu = screen.getByRole("menu", { name: "更多操作" });
    const second = screen.getByRole("menuitem", { name: "第二项" });
    Object.defineProperty(second, "offsetHeight", { value: 34, configurable: true });
    second.getBoundingClientRect = () => ({
      top: 40, bottom: 74, left: 0, right: 160, width: 160, height: 34, x: 0, y: 40, toJSON: () => ({}),
    });
    menu.getBoundingClientRect = () => ({
      top: 5, bottom: 85, left: 0, right: 170, width: 170, height: 80, x: 0, y: 5, toJSON: () => ({}),
    });
    fireEvent.mouseMove(second);
    expect(menu.dataset.hasIndicator).toBe("true");
    expect(menu.style.getPropertyValue("--wb-opt-y")).toBe("35px");
    expect(menu.style.getPropertyValue("--wb-opt-h")).toBe("34px");

    fireEvent.mouseLeave(menu);
    expect(menu.dataset.hasIndicator).toBeUndefined();
  });
});
