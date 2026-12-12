import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider, useToast } from "../src/components/toast.js";

describe("visual & interaction contracts", () => {
  it("enforces Scheme B semantic-tint Toast CSS without 3px corner-hook border, icon badge fill, or pill-in-pill action", () => {
    const css = readFileSync(resolve(process.cwd(), "src/styles/workbench.css"), "utf8");
    const start = css.indexOf("\n.wb-toast {");
    const end = css.indexOf("\n.wb-toasts__overflow {", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const toastSection = css.slice(start, end);
    expect(toastSection).toContain("background: var(--mt-info-bg);");
    expect(toastSection).toContain("border: 1px solid var(--mt-info-bd);");
    expect(toastSection).toContain(".wb-toast--error { background: var(--mt-danger-bg); border-color: var(--mt-danger-bd); }");
    expect(toastSection).toContain(".wb-toast--success { background: var(--mt-success-bg); border-color: var(--mt-success-bd); }");
    expect(toastSection).toContain(".wb-toast--busy { background: var(--mt-warning-bg); border-color: var(--mt-warning-bd); }");
    expect(toastSection).not.toContain("border-left:");
    expect(toastSection).not.toContain("border-left-color:");
    // Icon stays bare without circular tint background.
    const iconRule = toastSection.slice(toastSection.indexOf(".wb-toast__icon {"), toastSection.indexOf(".wb-toast__body {"));
    expect(iconRule).not.toContain("background:");
    // Action button stays borderless transparent Cobalt text with underline & hairline separator before close.
    const actionRule = toastSection.slice(toastSection.indexOf(".wb-toast__action {"));
    expect(actionRule).toContain("border: 0;");
    expect(actionRule).toContain("background: transparent;");
    expect(actionRule).toContain("color: var(--mt-navy-600);");
    expect(actionRule).toContain("text-decoration: underline;");
    expect(actionRule).toContain(".wb-toast__action:has(+ .wb-iconbtn)::after");

    function Trigger() {
      const toast = useToast();
      return (
        <button
          type="button"
          onClick={() => toast.notify("error", "家庭资料暂时无法读取", undefined, { action: { label: "重新读取", onClick: () => {} } })}
        >
          触发提示
        </button>
      );
    }
    const { container } = render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "触发提示" }));
    const alert = screen.getByRole("alert");
    expect(alert.className).toContain("wb-toast--error");
    expect(container.querySelector(".wb-toast__action")?.textContent).toBe("重新读取");
  });
});
