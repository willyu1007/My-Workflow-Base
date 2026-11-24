import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent,render,screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { expect,it,vi } from "vitest";
import { Dialog,Drawer,hasOpenModalLayer } from "../src/components/overlay.js";
import { Menu } from "../src/components/menu.js";
import { FloatingPanel } from "../src/components/floating-panel.js";
import { SurfaceCard } from "../src/components/surface-card.js";
import { SegmentedControl } from "../src/components/segmented-control.js";
import { Tabs } from "../src/components/tabs.js";
import { ToastProvider, useToast } from "../src/components/toast.js";

function Example() {
  const [open, setOpen] = useState(false);
  return <><button onClick={() => setOpen(true)}>打开资料</button>
    <Drawer open={open} title="资料" onClose={() => setOpen(false)}>
      <input aria-label="称呼" />
    </Drawer></>;
}

it("BA-33 Drawer 正确接收焦点，并在关闭后恢复焦点", async () => {
  const user = userEvent.setup(); render(<Example />);
  const opener = screen.getByRole("button", { name: "打开资料" });
  await user.click(opener);
  // Initial focus lands on the dialog panel itself (avoiding Safari header focus halo); Tab enters first control.
  expect(document.activeElement).toBe(screen.getByRole("dialog", { name: "资料" }));
  await user.keyboard("{Tab}");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "关闭" }));
  expect(opener.hasAttribute("inert")).toBe(true);
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(opener.hasAttribute("inert")).toBe(false);
  expect(document.activeElement).toBe(opener);
});

it("BA-34 子 Dialog 的 Escape 不关闭父 Drawer", async () => {
  // jsdom does not implement the browser's native dialog focus lifecycle.
  const show = vi.fn(function (this: HTMLDialogElement) { this.open = true; this.querySelector('input')?.focus(); });
  const close = vi.fn(function (this: HTMLDialogElement) { this.open = false; });
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperties(HTMLDialogElement.prototype, { showModal: { configurable: true, value: show }, close: { configurable: true, value: close } });
  const parentClose = vi.fn();
  function Nested() {
    const [open, setOpen] = useState(false);
    return <Drawer open title="资料" onClose={parentClose}>
      <button onClick={() => setOpen(true)}>修改资料</button>
      <Dialog open={open} title="修改" onClose={() => setOpen(false)}><input aria-label="称呼" /><button>编辑保存</button></Dialog>
    </Drawer>;
  }
  try {
    render(<Nested />);
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: '修改资料' });
    await user.click(trigger);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "修改" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "资料" })).toBeTruthy();
    expect(parentClose).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(trigger);
  } finally {
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }
});

it("嵌套 Drawer 按 Escape 仅关闭最上层 Drawer，不关闭父 Drawer", async () => {
  const user = userEvent.setup();
  const outerClose = vi.fn();
  function Stacked() {
    const [innerOpen, setInnerOpen] = useState(false);
    return (
      <Drawer open title="父抽屉" onClose={outerClose}>
        <button type="button" onClick={() => setInnerOpen(true)}>打开子抽屉</button>
        <Drawer open={innerOpen} title="子抽屉" onClose={() => setInnerOpen(false)}>
          <input aria-label="子抽屉输入" />
        </Drawer>
      </Drawer>
    );
  }
  render(<Stacked />);
  await user.click(screen.getByRole("button", { name: "打开子抽屉" }));
  expect(screen.getByRole("dialog", { name: "子抽屉" })).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog", { name: "子抽屉" })).toBeNull();
  expect(screen.getByRole("dialog", { name: "父抽屉" })).toBeTruthy();
  expect(outerClose).not.toHaveBeenCalled();
});

it("Drawer 打开期间动态挂载的背景兄弟节点也会自动被 inert 隔离", async () => {
  const user = userEvent.setup();
  function DynamicSibling() {
    const [open, setOpen] = useState(true);
    const [late, setLate] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>原按钮</button>
        {late ? <button type="button">后挂载背景按钮</button> : null}
        <Drawer open={open} title="资料" onClose={() => setOpen(false)}>
          <button type="button" onClick={() => setLate(true)}>触发背景更新</button>
        </Drawer>
      </>
    );
  }
  render(<DynamicSibling />);
  await user.click(screen.getByRole("button", { name: "触发背景更新" }));
  await Promise.resolve();
  const lateButton = screen.getByRole("button", { name: "后挂载背景按钮", hidden: true });
  expect(lateButton.hasAttribute("inert")).toBe(true);
});

it("Dialog dirty 守卫点击继续编辑时保留非受控子输入内容", async () => {
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
  const onClose = vi.fn();
  try {
    const user = userEvent.setup();
    const { unmount } = render(
      <Dialog open title="新建记录" dirty onClose={onClose}>
        <input aria-label="草稿内容" defaultValue="" />
      </Dialog>,
    );
    const input = screen.getByLabelText("草稿内容") as HTMLInputElement;
    await user.type(input, "午睡正常");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "继续编辑" }));
    await user.click(screen.getByRole("button", { name: "继续编辑" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect((screen.getByLabelText("草稿内容") as HTMLInputElement).value).toBe("午睡正常");
    expect(document.activeElement).toBe(input);
    expect(onClose).not.toHaveBeenCalled();
    unmount();
  } finally {
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }
});

it("Dialog 未启用 dirty 时保持子节点直接挂载，不破坏 :has(> child) 布局选择器", () => {
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
  try {
    const { container, unmount } = render(
      <Dialog open title="发布编排" onClose={() => {}}>
        <div className="nurture-pc">内容</div>
      </Dialog>,
    );
    const dialog = container.querySelector("dialog");
    expect(dialog?.querySelector(":scope > .nurture-pc")).not.toBeNull();
    unmount();
  } finally {
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }
});

it("ToastProvider 满 3 条 busy 后新推入带动作的错误提示不会被驱逐，且动作按钮激活后恢复前焦", async () => {
  const user = userEvent.setup();
  const retry = vi.fn();
  function Trigger() {
    const toast = useToast();
    return (
      <>
        <input aria-label="输入框" />
        <button type="button" onClick={() => {
          toast.notify("busy", "任务 1");
          toast.notify("busy", "任务 2");
          toast.notify("busy", "任务 3");
          toast.notify("error", "保存失败", undefined, { action: { label: "重试保存", onClick: retry } });
        }}>并发触发</button>
      </>
    );
  }
  render(<ToastProvider durationMs={60000}><Trigger /></ToastProvider>);
  await user.click(screen.getByRole("button", { name: "并发触发" }));
  expect(screen.queryByText("任务 1")).toBeNull();
  expect(screen.getByText("保存失败")).toBeTruthy();
  const input = screen.getByLabelText("输入框");
  input.focus();
  const actionBtn = screen.getByRole("button", { name: "重试保存" });
  actionBtn.focus();
  await user.keyboard("{Enter}");
  expect(retry).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(input);
});

it("Tabs 支持外部面板 aria-controls 关联，且整体 disabled 忙态保留已选页签焦点并阻止切换", async () => {
  const onChange = vi.fn();
  function Harness() {
    const [busy, setBusy] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setBusy((v) => !v)}>切换忙态</button>
        <Tabs
          label="复用方式"
          idBase="reuse"
          externalPanelId="reuse-panel"
          activeKey="previous"
          disabled={busy}
          onChange={onChange}
          items={[
            { key: "previous", label: "沿用上周" },
            { key: "apply", label: "应用安排" },
          ]}
        />
        <div role="tabpanel" id="reuse-panel" aria-labelledby="reuse-tab-previous">面板</div>
      </>
    );
  }
  render(<Harness />);
  const prevTab = screen.getByRole("tab", { name: "沿用上周" });
  const applyTab = screen.getByRole("tab", { name: "应用安排" });
  expect(prevTab.id).toBe("reuse-tab-previous");
  expect(prevTab.getAttribute("aria-controls")).toBe("reuse-panel");
  prevTab.focus();
  expect(document.activeElement).toBe(prevTab);
  // Enter busy state without blurring the focused selected tab!
  fireEvent.click(screen.getByRole("button", { name: "切换忙态" }));
  prevTab.focus();
  expect(prevTab.getAttribute("aria-disabled")).toBe("true");
  expect(prevTab.hasAttribute("disabled")).toBe(false);
  expect(applyTab.getAttribute("aria-disabled")).toBe("true");
  fireEvent.keyDown(prevTab.parentElement!, { key: "ArrowRight" });
  expect(document.activeElement).toBe(prevTab);
  expect(onChange).not.toHaveBeenCalled();
  // Pointer-down on an unselected locked tab prevents focus transfer away from the selected tab (S7).
  const md = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  applyTab.dispatchEvent(md);
  expect(md.defaultPrevented).toBe(true);
  fireEvent.click(applyTab);
  expect(document.activeElement).toBe(prevTab);
  expect(onChange).not.toHaveBeenCalled();
});

it("Drawer dirty 守卫经由遮罩点击后点继续编辑时恢复原输入焦点（S8）", async () => {
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
  const onClose = vi.fn();
  try {
    const user = userEvent.setup();
    const { container, unmount } = render(
      <Drawer open title="发消息给老师" dirty onClose={onClose}>
        <textarea aria-label="正文" defaultValue="原稿内容" />
      </Drawer>,
    );
    const textarea = screen.getByLabelText("正文") as HTMLTextAreaElement;
    textarea.focus();
    expect(document.activeElement).toBe(textarea);
    // Simulate backdrop click even if focus blurred to body before click arrived.
    const scrim = container.querySelector(".wb-overlay") as HTMLDivElement;
    textarea.blur();
    fireEvent.click(scrim);
    const keepBtn = screen.getByRole("button", { name: "继续编辑" });
    await user.click(keepBtn);
    expect(document.activeElement).toBe(textarea);
    expect(textarea.value).toBe("原稿内容");
    expect(onClose).not.toHaveBeenCalled();
    unmount();
  } finally {
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }
});

it("ToastProvider 支持动作按钮并限制最多同时显示 3 条提示", async () => {
  const user = userEvent.setup();
  const undo = vi.fn();
  function Trigger() {
    const toast = useToast();
    return (
      <>
        <button type="button" onClick={() => {
          toast.notify("info", "提示 1");
          toast.notify("info", "提示 2");
          toast.notify("info", "提示 3");
          toast.notify("success", "已删除餐点", undefined, { action: { label: "撤销删除", onClick: undo } });
        }}>连发四条</button>
      </>
    );
  }
  render(<ToastProvider durationMs={60000}><Trigger /></ToastProvider>);
  await user.click(screen.getByRole("button", { name: "连发四条" }));
  expect(screen.queryByText("提示 1")).toBeNull();
  expect(screen.getByText("提示 2")).toBeTruthy();
  expect(screen.getByText("提示 3")).toBeTruthy();
  expect(screen.getByText("已删除餐点")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "撤销删除" }));
  expect(undo).toHaveBeenCalledOnce();
  expect(screen.queryByText("已删除餐点")).toBeNull();
});

it("ToastProvider 保持折叠披露按钮稳定不丢焦，并在推入新提示时保留存活卡片重试按钮的节点与焦点（S10/S13/S14）", async () => {
  const user = userEvent.setup();
  const origMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("max-width: 920px"),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  const floatEl = document.createElement("div");
  floatEl.className = "wb-float";
  document.body.appendChild(floatEl);
  try {
    let newestId = 0;
    function Trigger() {
      const toast = useToast();
      return (
        <>
          <button type="button" onClick={() => {
            toast.notify("error", "失败 1", "说明 1");
            toast.notify("error", "失败 2", "说明 2");
            newestId = toast.notify("error", "失败 3", "说明 3", { action: { label: "重试 3", onClick: vi.fn() } });
          }}>推入三条</button>
          <button type="button" onClick={() => {
            newestId = toast.notify("error", "失败 4", "说明 4");
          }}>推入第四条</button>
          <button type="button" onClick={() => {
            toast.dismiss(newestId);
          }}>移除最新</button>
        </>
      );
    }
    const { container, unmount } = render(<ToastProvider durationMs={60000}><Trigger /></ToastProvider>);
    await user.click(screen.getByRole("button", { name: "推入三条" }));
    const toggleBefore = screen.getByRole("button", { name: /另有 2 条较早提示/ });
    toggleBefore.focus();
    expect(document.activeElement).toBe(toggleBefore);
    // Push toast 4 & remove newest while disclosure holds focus -> exact same button node keeps focus (S13)!
    fireEvent.click(screen.getByRole("button", { name: "推入第四条" }));
    expect(screen.getByRole("button", { name: /另有 2 条较早提示/ })).toBe(toggleBefore);
    expect(document.activeElement).toBe(toggleBefore);
    fireEvent.click(screen.getByRole("button", { name: "移除最新" }));
    expect(screen.getByRole("button", { name: /另有 1 条较早提示/ })).toBe(toggleBefore);
    expect(document.activeElement).toBe(toggleBefore);

    // Expand and focus toast 3's Retry, then push toast 4 -> Retry node & focus survive (S10)!
    await user.click(toggleBefore);
    const retry3Before = screen.getByRole("button", { name: "重试 3" });
    retry3Before.focus();
    expect(document.activeElement).toBe(retry3Before);
    fireEvent.click(screen.getByRole("button", { name: "推入第四条" }));
    const retry3After = screen.getByRole("button", { name: "重试 3" });
    expect(retry3After).toBe(retry3Before);
    expect(document.activeElement).toBe(retry3Before);
    const list = container.querySelector(".wb-toasts > .wb-toasts__list") as HTMLDivElement;
    expect(container.querySelector(".wb-toasts > .wb-toasts__overflow")).toBe(toggleBefore);
    expect(list).not.toBeNull();
    // Moving focus outside the list and pushing a new toast resets stale scrollTop to 0 without moving focus (R10-A).
    list.scrollTop = 131;
    toggleBefore.focus();
    fireEvent.click(screen.getByRole("button", { name: "推入第四条" }));
    expect(list.scrollTop).toBe(0);
    // Dismissing/expiring the newest toast MUST NOT reset scrollTop while reading an older card (R11-1).
    list.scrollTop = 140;
    fireEvent.click(screen.getByRole("button", { name: "移除最新" }));
    expect(list.scrollTop).toBe(140);
    unmount();
  } finally {
    floatEl.remove();
    window.matchMedia = origMatchMedia;
  }
});

it("紧凑浮窗下仅在真实溢出（>2px）时启用内滚与 Tab 停靠，且收敛或退出紧凑态时交接焦点不跌落到 body（R14-1/R14-2）", async () => {
  const user = userEvent.setup();
  const origMatchMedia = window.matchMedia;
  let narrowMatches = true;
  const mqListeners = new Set<() => void>();
  window.matchMedia = vi.fn((query: string) => ({
    get matches() { return query.includes("max-width: 920px") ? narrowMatches : false; },
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: (_type: string, cb: () => void) => { mqListeners.add(cb); },
    removeEventListener: (_type: string, cb: () => void) => { mqListeners.delete(cb); },
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  const floatEl = document.createElement("div");
  floatEl.className = "wb-float";
  document.body.appendChild(floatEl);
  try {
    function Trigger() {
      const toast = useToast();
      return (
        <>
          <button type="button" onClick={() => {
            toast.notify("error", "退费申请未通过审核", "请先核对凭证", { action: { label: "重试提交", onClick: vi.fn() } });
          }}>推入混合提示</button>
          <button type="button" onClick={() => {
            toast.notify("error", "提醒未送达");
          }}>推入纯标题提示</button>
        </>
      );
    }
    const { container, unmount } = render(<ToastProvider durationMs={60000}><Trigger /></ToastProvider>);
    await user.click(screen.getByRole("button", { name: "推入纯标题提示" }));
    const titleOnlyBody = container.querySelector(".wb-toast__body") as HTMLDivElement;
    // 1px phantom glyph delta (17 vs 16) MUST NOT turn title-only body into an inner scroll container (R14-1).
    Object.defineProperty(titleOnlyBody, "clientHeight", { configurable: true, value: 16 });
    Object.defineProperty(titleOnlyBody, "scrollHeight", { configurable: true, value: 17 });
    fireEvent(window, new Event("resize"));
    expect(titleOnlyBody.classList.contains("wb-toast__body--scroll")).toBe(false);
    expect(titleOnlyBody.hasAttribute("tabindex")).toBe(false);

    // Real overflow (>2px) enables keyboard-focusable scroll on title-only body.
    Object.defineProperty(titleOnlyBody, "scrollHeight", { configurable: true, value: 52 });
    fireEvent(window, new Event("resize"));
    expect(titleOnlyBody.classList.contains("wb-toast__body--scroll")).toBe(true);
    expect(titleOnlyBody.getAttribute("tabindex")).toBe("0");

    // Mixed alert: wrapped title gets --scroll + tabIndex=0; non-overflowing msg stays out of Tab order,
    // while overflowing msg gets --scroll + tabIndex=0 and receives focus handoff from title (R14-2 / Carbon D6).
    await user.click(screen.getByRole("button", { name: "推入混合提示" }));
    const titles = container.querySelectorAll<HTMLDivElement>(".wb-toast__title");
    const mixedTitle = titles[titles.length - 1]!;
    const mixedMsg = container.querySelector(".wb-toast__msg") as HTMLDivElement;
    Object.defineProperty(mixedTitle, "clientHeight", { configurable: true, value: 17 });
    let mixedScrollHeight = 34;
    Object.defineProperty(mixedTitle, "scrollHeight", { configurable: true, get: () => mixedScrollHeight });
    Object.defineProperty(mixedMsg, "clientHeight", { configurable: true, value: 18 });
    let msgScrollHeight = 18;
    Object.defineProperty(mixedMsg, "scrollHeight", { configurable: true, get: () => msgScrollHeight });
    fireEvent(window, new Event("resize"));
    expect(mixedTitle.classList.contains("wb-toast__title--scroll")).toBe(true);
    expect(mixedTitle.getAttribute("tabindex")).toBe("0");
    // Single-line non-overflowing msg must NOT introduce an unnecessary Tab stop.
    expect(mixedMsg.classList.contains("wb-toast__msg--scroll")).toBe(false);
    expect(mixedMsg.hasAttribute("tabindex")).toBe(false);

    // Overflowing msg (>2px) upgrades to focusable scroller and receives handoff when title stops wrapping.
    msgScrollHeight = 54;
    fireEvent(window, new Event("resize"));
    expect(mixedMsg.classList.contains("wb-toast__msg--scroll")).toBe(true);
    expect(mixedMsg.getAttribute("tabindex")).toBe("0");
    mixedTitle.focus();
    expect(document.activeElement).toBe(mixedTitle);

    mixedScrollHeight = 17;
    fireEvent(window, new Event("resize"));
    expect(mixedTitle.classList.contains("wb-toast__title--scroll")).toBe(false);
    expect(mixedTitle.hasAttribute("tabindex")).toBe(false);
    expect(document.activeElement).toBe(mixedMsg);

    // When overflowing msg stops overflowing while still focused -> hands off to Retry action button, never BODY.
    msgScrollHeight = 18;
    fireEvent(window, new Event("resize"));
    expect(mixedMsg.classList.contains("wb-toast__msg--scroll")).toBe(false);
    expect(mixedMsg.hasAttribute("tabindex")).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "重试提交" }));

    // Leave compact mode (>920px) cleanly preserves action focus.
    narrowMatches = false;
    act(() => {
      for (const cb of mqListeners) cb();
    });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "重试提交" }));
    unmount();
  } finally {
    floatEl.remove();
    window.matchMedia = origMatchMedia;
  }
});

it("FloatingPanel hideLauncher 隐藏右下角悬浮球，并在 Esc 关闭后将焦点归还给宿主触发按钮", async () => {
  const user = userEvent.setup();
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>顶栏助手</button>
        <FloatingPanel open={open} onOpenChange={setOpen} title="工作台助手" icon={<span />} hideLauncher>
          <p>面板内容</p>
        </FloatingPanel>
      </>
    );
  }
  const { container } = render(<Harness />);
  expect(container.querySelector(".wb-float-bubble")).toBeNull();
  const trigger = screen.getByRole("button", { name: "顶栏助手" });
  trigger.focus();
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "工作台助手" });
  expect(dialog).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog", { name: "工作台助手" })).toBeNull();
  expect(container.querySelector(".wb-float-bubble")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it("SegmentedControl 提供 radiogroup 语义与方向键 roving tabIndex，Dialog variant='command' 与 hasOpenModalLayer 正常生效", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  function RadioHarness() {
    const [val, setVal] = useState<"a" | "b" | "c">("a");
    return (
      <SegmentedControl
        label="当天安排"
        value={val}
        options={[{ value: "a", label: "上课" }, { value: "b", label: "休园" }, { value: "c", label: "补课" }]}
        onChange={(next) => { setVal(next); onChange(next); }}
      />
    );
  }
  const { unmount } = render(<RadioHarness />);
  const radioA = screen.getByRole("radio", { name: "上课" });
  const radioB = screen.getByRole("radio", { name: "休园" });
  expect(radioA.getAttribute("aria-checked")).toBe("true");
  expect(radioA.tabIndex).toBe(0);
  expect(radioB.tabIndex).toBe(-1);
  radioA.focus();
  await user.keyboard("{ArrowRight}");
  expect(onChange).toHaveBeenCalledWith("b");
  expect(document.activeElement).toBe(radioB);
  expect(radioB.getAttribute("aria-checked")).toBe("true");
  unmount();

  expect(hasOpenModalLayer()).toBe(false);
  const { unmount: unmountDrawer } = render(
    <Drawer open title="文档编辑" onClose={() => {}}>
      <p>编辑中</p>
    </Drawer>,
  );
  expect(hasOpenModalLayer()).toBe(true);
  unmountDrawer();
  expect(hasOpenModalLayer()).toBe(false);
});

it("Dialog 在中文 IME 组合输入期间忽略 Escape，SegmentedControl 忙态禁用保持焦点且支持 Home/End", async () => {
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
  const onClose = vi.fn();
  try {
    const { container, unmount } = render(
      <Dialog open variant="form" title="登记缴费" onClose={onClose}>
        <input aria-label="金额" />
      </Dialog>,
    );
    const dialog = container.querySelector("dialog");
    expect(dialog?.className).toContain("wb-dialog--form");
    const input = screen.getByLabelText("金额");
    fireEvent.compositionStart(input);
    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
  } finally {
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }

  const user = userEvent.setup();
  const onChange = vi.fn();
  function BusyRadioHarness() {
    const [val, setVal] = useState<"a" | "b" | "c">("a");
    const [busy, setBusy] = useState(false);
    return (
      <>
        <SegmentedControl
          label="园历类型"
          value={val}
          disabled={busy}
          options={[{ value: "a", label: "上课" }, { value: "b", label: "休园" }, { value: "c", label: "补课" }]}
          onChange={(next) => { setVal(next); onChange(next); setBusy(true); }}
        />
        <button type="button" onClick={() => setBusy(false)}>完成</button>
      </>
    );
  }
  const { unmount: unmountSeg } = render(<BusyRadioHarness />);
  const radioA = screen.getByRole("radio", { name: "上课" });
  const radioC = screen.getByRole("radio", { name: "补课" });
  radioA.focus();
  await user.keyboard("{End}");
  expect(onChange).toHaveBeenCalledWith("c");
  expect(document.activeElement).toBe(radioC);
  expect(radioC.getAttribute("aria-disabled")).toBe("true");
  expect(radioC.hasAttribute("disabled")).toBe(false);
  // While busy, arrow key does not mutate value and keeps focus intact.
  await user.keyboard("{Home}");
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(radioC);
  unmountSeg();
});

it("SegmentedControl 支持 count 数字徽标且动态更新计数时保持焦点，Toast 聚焦期间指针离开不提前恢复自动关闭", async () => {
  const user = userEvent.setup();
  function CountHarness() {
    const [val, setVal] = useState<"all" | "open" | "stuck">("all");
    const [counts, setCounts] = useState({ all: 4, open: 2, stuck: 0 });
    return (
      <>
        <SegmentedControl
          label="筛选状态"
          value={val}
          options={[
            { value: "all", label: "全部", count: counts.all },
            { value: "open", label: "待处理", count: counts.open },
            { value: "stuck", label: "卡住", count: counts.stuck },
          ]}
          onChange={setVal}
        />
        <button type="button" onClick={() => setCounts({ all: 5, open: 3, stuck: 1 })}>更新计数</button>
      </>
    );
  }
  const { unmount: unmountCounts } = render(<CountHarness />);
  const radios = screen.getAllByRole("radio");
  expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  expect(radios[2]!.querySelector(".wb-segmented__count--zero")?.textContent).toBe("0");
  radios[0]!.focus();
  await user.keyboard("{ArrowRight}");
  expect(document.activeElement).toBe(radios[1]);
  await user.click(screen.getByRole("button", { name: "更新计数" }));
  radios[1]!.focus();
  expect(radios[1]!.textContent).toContain("3");
  expect(document.activeElement).toBe(radios[1]);
  unmountCounts();

  vi.useFakeTimers();
  try {
    function FocusToastHarness() {
      const { notify } = useToast();
      return <button type="button" onClick={() => notify("info", "已保存", "提示内容")}>触发提示</button>;
    }
    const { unmount: unmountToast } = render(<ToastProvider durationMs={1000}><FocusToastHarness /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "触发提示" }));
    const status = screen.getByRole("status");
    const closeBtn = screen.getByRole("button", { name: "关闭" });
    fireEvent.mouseEnter(status);
    fireEvent.focus(closeBtn);
    fireEvent.mouseLeave(status);
    // Focus is still inside the toast, so auto-close must stay paused after mouseLeave!
    act(() => { vi.advanceTimersByTime(1500); });
    expect(screen.queryByRole("status")).not.toBeNull();
    fireEvent.blur(closeBtn);
    act(() => { vi.advanceTimersByTime(1100); });
    expect(screen.queryByRole("status")).toBeNull();
    unmountToast();
  } finally {
    vi.useRealTimers();
  }
});

it("Drawer 保留 React autoFocus 输入焦点，Dialog 仅在声明 data-wb-autofocus 时聚焦控件", async () => {
  const user = userEvent.setup();
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; this.querySelector<HTMLElement>("button, input")?.focus(); } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
  try {
    function Harness() {
      const [drawerOpen, setDrawerOpen] = useState(false);
      const [dialogOpen, setDialogOpen] = useState(false);
      const [plainDialogOpen, setPlainDialogOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setDrawerOpen(true)}>打开抽屉</button>
          <button type="button" onClick={() => setDialogOpen(true)}>打开表单弹窗</button>
          <button type="button" onClick={() => setPlainDialogOpen(true)}>打开普通弹窗</button>
          <Drawer open={drawerOpen} title="新建活动" onClose={() => setDrawerOpen(false)}>
            <input aria-label="活动名称" autoFocus />
          </Drawer>
          <Dialog open={dialogOpen} title="新建餐单" onClose={() => setDialogOpen(false)}>
            <input aria-label="餐单名称" autoFocus data-wb-autofocus="" />
          </Dialog>
          <Dialog open={plainDialogOpen} title="发布编排" onClose={() => setPlainDialogOpen(false)}>
            <button type="button">我的草稿</button>
          </Dialog>
        </>
      );
    }
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "打开抽屉" }));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "活动名称" }));
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "打开表单弹窗" }));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "餐单名称" }));
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "打开普通弹窗" }));
    expect(document.activeElement).toBe(screen.getByRole("dialog", { name: "发布编排" }));
    await user.keyboard("{Escape}");
  } finally {
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }
});

it("Drawer 内默认 portal 触发型 Menu 不被标为 inert，Escape 先关菜单且 Tab 正常进出菜单", async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const onSelect = vi.fn();
  render(
    <Drawer open title="筛选抽屉" onClose={onClose}>
      <Menu label="班型筛选" trigger="全部班型">
        <button type="button" role="menuitem" onClick={onSelect}>小班</button>
        <button type="button" role="menuitem">中班</button>
      </Menu>
    </Drawer>,
  );
  const trigger = screen.getByRole("button", { name: "班型筛选" });
  await user.click(trigger);
  const menu = screen.getByRole("menu", { name: "班型筛选" });
  expect(menu.hasAttribute("inert")).toBe(false);
  expect(menu.closest("[inert]")).toBeNull();

  // Tab from open trigger enters the portalled menu rather than wrapping inside Drawer.
  trigger.focus();
  await user.keyboard("{Tab}");
  expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "小班" }));

  // Tab past the last menu item closes the menu and returns focus to trigger inside Drawer.
  await user.keyboard("{Tab}{Tab}");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(document.activeElement).toBe(trigger);

  // Escape closes only the portalled menu and keeps Drawer open.
  await user.click(trigger);
  expect(screen.getByRole("menu", { name: "班型筛选" })).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(screen.getByRole("dialog", { name: "筛选抽屉" })).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();

  // Clicking a menu item works inside Drawer.
  await user.click(trigger);
  await user.click(screen.getByRole("menuitem", { name: "小班" }));
  expect(onSelect).toHaveBeenCalledOnce();
});

it("SegmentedControl 与 Tabs 零计数徽标维持 WCAG AA 对比度、支持多行换行且 hover/disabled 层叠无冲突", async () => {
  const user = userEvent.setup();
  const tokensCss = readFileSync(resolve(import.meta.dirname, "../src/styles/tokens.css"), "utf8");
  const workbenchCss = readFileSync(resolve(import.meta.dirname, "../src/styles/workbench.css"), "utf8");
  const componentsCss = readFileSync(resolve(import.meta.dirname, "../src/styles/components.css"), "utf8");

  // Resolve CSS token aliases from tokens.css and verify true WCAG 2.1 contrast ratios (>= 4.5:1 AA).
  const tokens = new Map<string, string>();
  for (const match of tokensCss.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    tokens.set(match[1]!, match[2]!.trim());
  }
  const resolveHex = (expr: string): string => {
    let cur = expr.trim();
    for (let depth = 0; depth < 6; depth++) {
      const ref = cur.match(/^var\((--[a-z0-9-]+)\)$/i);
      if (!ref) break;
      cur = tokens.get(ref[1]!) ?? cur;
    }
    if (!/^#[0-9a-f]{6}$/i.test(cur)) throw new Error(`Expected 6-digit hex token, got ${cur}`);
    return cur;
  };
  const luminance = (hex: string): number => {
    const ch = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
  };
  const contrast = (fg: string, bg: string): number => {
    const [l1, l2] = [luminance(resolveHex(fg)), luminance(resolveHex(bg))].sort((a, b) => b - a);
    return (l1! + 0.05) / (l2! + 0.05);
  };

  expect(contrast("var(--fg-3)", "var(--bg-sunken)")).toBeGreaterThanOrEqual(4.5);
  expect(contrast("var(--fg-3)", "var(--bg-surface)")).toBeGreaterThanOrEqual(4.5);
  expect(contrast("var(--fg-on-navy)", "var(--mt-navy)")).toBeGreaterThanOrEqual(4.5);

  // Zero-count rules stay opaque; track grows cleanly when wrapping; hover does not override active Cobalt ink; single disabled rule.
  const zeroRules = workbenchCss.match(/\.wb-segmented[^\n]*__count--zero\s*\{[^}]*\}/g) ?? [];
  expect(zeroRules.length).toBeGreaterThanOrEqual(2);
  for (const rule of zeroRules) {
    expect(rule).not.toMatch(/\bopacity\s*:/);
    expect(rule).toMatch(/color\s*:\s*var\(--fg-3\)/);
    expect(rule).toMatch(/font-weight\s*:\s*400/);
  }
  const segTrack = workbenchCss.match(/\.wb-segmented\s*\{[^}]*\}/)?.[0] ?? "";
  expect(segTrack).toMatch(/min-height\s*:\s*34px/);
  expect(segTrack).toMatch(/height\s*:\s*auto/);
  expect(workbenchCss).toMatch(/\.wb-segmented__item:not\(\.wb-segmented__item--active\):hover\s*\{/);
  expect(workbenchCss.match(/\.wb-segmented__item\[aria-disabled="true"\]\s*\{/g) ?? []).toHaveLength(1);
  expect(workbenchCss).toMatch(/\.wb-segmented--navy\s+\.wb-segmented__item--active\s+\.wb-segmented__count\s*\{\s*color:\s*inherit;/);
  expect(componentsCss).toMatch(/\.wb-scene__bar\s+\.wb-action,\s*\.wb-scene__actions\s+\.wb-action\s*\{[^}]*min-height:\s*34px;/);

  function ZeroHarness({ className }: { readonly className?: string }) {
    const [val, setVal] = useState<"open" | "empty">("open");
    return (
      <SegmentedControl
        label="零计数筛选"
        {...(className ? { className } : {})}
        value={val}
        options={[
          { value: "open", label: "待处理", count: 2 },
          { value: "empty", label: "已完成", count: 0 },
        ]}
        onChange={setVal}
      />
    );
  }

  const { unmount: unmountDefault } = render(<ZeroHarness />);
  const radios = screen.getAllByRole("radio");
  expect(radios[1]!.querySelector(".wb-segmented__count.wb-segmented__count--zero")?.textContent).toBe("0");
  await user.click(radios[1]!);
  expect(radios[1]!.getAttribute("aria-checked")).toBe("true");
  expect(radios[1]!.classList.contains("wb-segmented__item--active")).toBe(true);
  expect(radios[1]!.querySelector(".wb-segmented__count.wb-segmented__count--zero")?.textContent).toBe("0");
  unmountDefault();

  const { unmount: unmountNavy } = render(<ZeroHarness className="wb-segmented--navy" />);
  const navyRadios = screen.getAllByRole("radio");
  await user.click(navyRadios[1]!);
  expect(navyRadios[1]!.closest(".wb-segmented--navy")).not.toBeNull();
  expect(navyRadios[1]!.querySelector(".wb-segmented__count.wb-segmented__count--zero")?.textContent).toBe("0");
  unmountNavy();

  // Tabs also applies zero-count modifier.
  const { unmount: unmountTabs } = render(
    <Tabs
      activeKey="zero"
      onChange={() => undefined}
      items={[
        { key: "active", label: "进行中", count: 3 },
        { key: "zero", label: "待补齐", count: 0 },
      ]}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  expect(tabs[1]!.querySelector(".wb-segmented__count.wb-segmented__count--zero")?.textContent).toBe("0");
  expect(tabs[0]!.querySelector(".wb-segmented__count--zero")).toBeNull();
  unmountTabs();
});

it("FloatingPanel 隐藏浮动气泡且内容含 autoFocus 时，按 Escape 准确恢复焦点至顶栏触发按钮", async () => {
  const user = userEvent.setup();
  function ExternalLauncherHarness({ passRef }: { readonly passRef: boolean }) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    return (
      <>
        <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>工作台助手</button>
        <FloatingPanel
          open={open}
          onOpenChange={setOpen}
          title="工作台助手"
          icon={<span />}
          hideLauncher
          {...(passRef ? { returnFocusTo: triggerRef } : {})}
          footer={<input aria-label="问助手输入框" autoFocus />}
        >
          <p>欢迎使用</p>
        </FloatingPanel>
      </>
    );
  }

  for (const passRef of [true, false]) {
    const { unmount } = render(<ExternalLauncherHarness passRef={passRef} />);
    const trigger = screen.getByRole("button", { name: "工作台助手" });
    await user.click(trigger);
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "问助手输入框" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "工作台助手" })).toBeNull();
    expect(document.activeElement).toBe(trigger);
    unmount();
  }
});

it("FloatingPanel 左上角拖拽点支持自由缩放并钳制边界，方案 A 令牌满足 WCAG AA 对比度", () => {
  const { container, unmount } = render(
    <FloatingPanel open onOpenChange={() => undefined} title="工作台助手" icon={<span />} hideLauncher>
      <p>对话内容</p>
    </FloatingPanel>,
  );
  const dialog = screen.getByRole("dialog", { name: "工作台助手" });
  const handle = container.querySelector<HTMLDivElement>(".wb-float__resize")!;
  expect(handle).not.toBeNull();
  handle.setPointerCapture = vi.fn();
  vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue({
    x: 856, y: 176, width: 400, height: 600,
    top: 176, right: 1256, bottom: 776, left: 856,
    toJSON: () => ({}),
  });

  // Drag top-left corner 120px left and 80px up -> grows to 520x680.
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 856, clientY: 176 });
  expect(dialog.classList.contains("wb-float--resizing")).toBe(true);
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 736, clientY: 96 });
  expect(dialog.style.width).toBe("520px");
  expect(dialog.style.height).toBe("680px");
  // Extreme shrink clamps to min 340x360.
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 1200, clientY: 700 });
  expect(dialog.style.width).toBe("340px");
  expect(dialog.style.height).toBe("360px");
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(dialog.classList.contains("wb-float--resizing")).toBe(false);
  unmount();

  const tokensCss = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");
  const token = (name: string) => {
    const match = tokensCss.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`));
    if (!match) throw new Error(`Missing token ${name}`);
    return match[1]!;
  };
  const lum = (hex: string) => {
    const [r, g, b] = [0, 2, 4].map((offset) => {
      const c = parseInt(hex.slice(1 + offset, 3 + offset), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };
  expect(tokensCss).not.toContain("#ECFDF5");
  expect(tokensCss).toContain("--wb-mid-width:");
  expect(tokensCss).toContain("--wb-detail-max:");
  expect(tokensCss).toContain("--mt-info-bd:");
  expect(ratio("#FFFFFF", token("--mt-orange-fill"))).toBeGreaterThanOrEqual(4.5);
  expect(ratio(token("--mt-success"), token("--mt-success-bg"))).toBeGreaterThanOrEqual(5.9);
  expect(ratio(token("--mt-success"), token("--mt-success-soft"))).toBeGreaterThanOrEqual(5.9);
  expect(ratio(token("--mt-warning"), token("--mt-warning-bg"))).toBeGreaterThanOrEqual(5.9);
  expect(ratio(token("--mt-danger"), token("--mt-danger-bg"))).toBeGreaterThanOrEqual(5.9);
  expect(ratio(token("--mt-navy-700"), token("--mt-navy-50"))).toBeGreaterThanOrEqual(5.9);
  expect(ratio(token("--mt-ink-4"), token("--mt-sand-2"))).toBeGreaterThanOrEqual(4.5);
  expect(ratio(token("--mt-ink-4"), token("--bg-canvas-cards"))).toBeGreaterThanOrEqual(4.5);

  const card = render(
    <SurfaceCard title="测试卡片" desc="说明文案" trailing={<span>共 2 项</span>} flush>
      <div>内容体</div>
    </SurfaceCard>,
  );
  expect(card.container.querySelector(".wb-surface-card__title")?.textContent).toBe("测试卡片");
  expect(card.container.querySelector(".wb-surface-card__body--flush")).not.toBeNull();
  card.unmount();
});
