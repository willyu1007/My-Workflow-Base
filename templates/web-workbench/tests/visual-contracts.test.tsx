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

it("sizes a structured dialog to its content in WebKit and hides discarded form fields", () => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(readFileSync("src/styles/workbench.css", "utf8"));
  const rules = new Map(Array.from(sheet.cssRules)
    .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    .map(rule => [rule.selectorText, rule.style]));
  const selector = ".wb-dialog--structured > .wb-dialog__body";
  expect(rules.get(selector)?.flex).toBe("1 1 auto");
  expect(rules.get(selector)?.overflowY).toBe("auto");
  expect(rules.get(selector + "[hidden]")?.display).toBe("none");
});

it("uses the shipped semantic scale and modal blur in the authoring guides", () => {
  const type = readFileSync("TYPOGRAPHY.md", "utf8");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  function token(key: string) {
    const value = tokens.match(new RegExp("--" + key + ": +([0-9.]+)"))?.[1];
    if (!value) throw new Error(key);
    return value;
  }
  for (const role of ["Display", "H1", "H2", "H3", "H4", "Body"]) {
    const scale = ["size", "lh", "weight"].map(k => token(role.toLowerCase() + "-" + k));
    expect(type).toContain("| " + role + " | " + scale.join(" / ") + " |");
  }
  const css = readFileSync("src/styles/workbench.css", "utf8");
  const blur = css.match(/\.wb-dialog\[open\]::backdrop\s*\{[^}]*?backdrop-filter:\s*(blur\([^)]+\))/)?.[1];
  expect(blur).toBeTruthy();
  expect(css).toMatch(/body:has\(\.wb-dialog\[open\]\) \.wb-overlay[^{}]*\{[^}]*background: transparent;[^}]*backdrop-filter: none;/);
  for (const layer of ["mid", "sidebar"]) {
    const single = css.match(/body:has\(\.wb-dialog\[open\]\) \.wb-overlay[^{}]*\{[^}]*\}/)?.[0];
    expect(single).toContain(".wb-" + layer + "__backdrop");
  }
  expect(readFileSync("INTERACTION.md", "utf8")).toContain("backdrop-filter: " + blur);
});

it("distinguishes input labels from read-only value labels", () => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(readFileSync("src/styles/components.css", "utf8"));
  const selectors = Array.from(sheet.cssRules)
    .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    .flatMap(rule => rule.selectorText.split(",").map(part => part.trim()));
  expect(selectors).toContain(".mt-field-label");
  expect(selectors).toContain(".mt-value-label");
  expect(selectors).not.toContain(".mt-label");
});
