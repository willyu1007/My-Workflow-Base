import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  EntryAccessory,
  EntryActions,
  EntryAlert,
  EntryChoice,
  EntryChoices,
  EntryCopy,
  EntryFrame,
  EntryHeading,
  EntryNotice,
  EntryQuiet,
  EntrySubmit,
} from "../src/entry.js";

describe("EntryFrame", () => {
  it("renders scenario-neutral chrome, multi-item accessory slot, heading, choices, and quiet action", () => {
    const { container } = render(
      <EntryFrame
        scene="示例场景"
        accessory={
          <>
            <a href="https://example.com">返回上级</a>
            <EntryAccessory label="选项">
              <p>附加说明</p>
            </EntryAccessory>
          </>
        }
      >
        <EntryNotice>会话提示</EntryNotice>
        <EntryHeading aside="王老师">选择工作区</EntryHeading>
        <EntryChoices>
          <EntryChoice title="主校区" caption="管理员" actionLabel="进入" />
        </EntryChoices>
        <EntryActions>
          <EntrySubmit>继续</EntrySubmit>
          <EntrySubmit kind="ghost">取消</EntrySubmit>
        </EntryActions>
        <EntryQuiet>
          <EntrySubmit kind="quiet">退出</EntrySubmit>
        </EntryQuiet>
      </EntryFrame>,
    );

    expect(container.querySelector("main.wb-entry")).toBeTruthy();
    expect(container.querySelector(".wb-entry__chrome")).toBeTruthy();
    expect(container.querySelector(".wb-entry__accessory-slot a")?.getAttribute("href")).toBe("https://example.com");
    expect(container.querySelector(".wb-entry__body")).toBeTruthy();
    expect(screen.getByRole("img", { name: "morethan" })).toBeTruthy();
    expect(screen.getByText("示例场景")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("会话提示");
    expect(screen.getByRole("heading", { name: "选择工作区" })).toBeTruthy();
    expect(screen.getByText("主校区")).toBeTruthy();
    expect(screen.getByRole("button", { name: "退出" })).toBeTruthy();
  });

  it("renders alert and copy states without scenario vocabulary", () => {
    render(
      <EntryFrame scene="示例场景">
        <EntryAlert>暂时无法进入</EntryAlert>
        <EntryCopy>请稍后重试。</EntryCopy>
      </EntryFrame>,
    );

    expect(screen.getByRole("heading", { name: "暂时无法进入" })).toBeTruthy();
    expect(screen.getByText("请稍后重试。")).toBeTruthy();
  });
});
