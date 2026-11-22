import { fireEvent,render,screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect,it,vi } from "vitest";
import { Dialog,Drawer } from "../src/components/overlay.js";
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
    await user.click(screen.getByRole("button", { name: "继续编辑" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect((screen.getByLabelText("草稿内容") as HTMLInputElement).value).toBe("午睡正常");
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
