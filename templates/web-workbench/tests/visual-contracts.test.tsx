import { readFileSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "../src/components/toast.js";

it("keeps the error toast actionable and uses the semantic palette", () => {
  const retry = vi.fn();
  function Trigger() {
    const toast = useToast();
    const action = { label: "重新读取", onClick: retry };
    return <button onClick={() => toast.notify("error", "资料暂时无法读取", undefined, { action })}>触发提示</button>;
  }

  render(<ToastProvider><Trigger /></ToastProvider>);
  fireEvent.click(screen.getByRole("button", { name: "触发提示" }));
  const alert = screen.getByRole("alert");
  expect(alert.classList.contains("wb-toast--error")).toBe(true);
  const action = within(alert).getByRole("button", { name: "重新读取" });
  expect(action.classList.contains("wb-toast__action")).toBe(true);
  fireEvent.click(action);
  expect(retry).toHaveBeenCalledTimes(1);

  // Inspect parsed declarations. Reformatting or moving rules should not change the contract.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(readFileSync("src/styles/workbench.css", "utf8"));
  const rules = new Map(Array.from(sheet.cssRules)
    .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    .map(rule => [rule.selectorText, rule.style]));
  expect(rules.get(".wb-toast")).toMatchObject({ background: "var(--mt-info-bg)", border: "1px solid var(--mt-info-bd)", borderLeft: "" });
  expect(rules.get(".wb-toast--error")).toMatchObject({ background: "var(--mt-danger-bg)", borderColor: "var(--mt-danger-bd)" });
  expect(rules.get(".wb-toast--success")).toMatchObject({ background: "var(--mt-success-bg)", borderColor: "var(--mt-success-bd)" });
  expect(rules.get(".wb-toast--busy")).toMatchObject({ background: "var(--mt-warning-bg)", borderColor: "var(--mt-warning-bd)" });
  expect(rules.get(".wb-toast__icon")?.background).toBe("");
  expect(Array.from(rules.entries()).filter(([selector, style]) =>
    /^\.wb-toast(?:--[\w-]+)?$/.test(selector) && (style.borderLeft || style.borderLeftColor),
  )).toEqual([]);
  expect(rules.get(".wb-toast__action")).toMatchObject({
    background: "transparent", borderWidth: "0px", color: "var(--mt-navy-600)", textDecoration: "underline",
  });
  expect(rules.has(".wb-toast__action:has(+ .wb-iconbtn)::after")).toBe(true);
});
