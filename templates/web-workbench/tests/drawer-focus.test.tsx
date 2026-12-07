import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { Dialog, Drawer } from "../src/components/overlay.js";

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
  const show = vi.fn(function (this: HTMLDialogElement) { this.open = true; this.querySelector("input")?.focus(); });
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
    const trigger = screen.getByRole("button", { name: "修改资料" });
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

it("Dialog 三段式插槽渲染 eyebrow/desc/footer 与关闭键，且普通模式保持直子结构", async () => {
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
  const onClose = vi.fn();
  try {
    const user = userEvent.setup();
    const { rerender, unmount } = render(
      <Dialog
        open
        eyebrow="发送结果"
        title="已保存 1 个班的班级周计划协作草稿"
        desc="老师可继续填写与协作。"
        footer={<button type="button" onClick={onClose}>返回触达与跟进</button>}
        onClose={onClose}
      >
        <div>对象行</div>
      </Dialog>,
    );
    const dialog = screen.getByRole("dialog", { name: "已保存 1 个班的班级周计划协作草稿" });
    expect(dialog.classList.contains("wb-dialog--structured")).toBe(true);
    expect(screen.getByText("发送结果")).toBeTruthy();
    expect(screen.getByText("老师可继续填写与协作。")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "关闭" }));
    expect(onClose).toHaveBeenCalledOnce();

    rerender(
      <Dialog open title="纯子内容弹窗" onClose={onClose}>
        <div className="nurture-pc">直接子节点</div>
      </Dialog>,
    );
    const bare = screen.getByRole("dialog", { name: "纯子内容弹窗" });
    expect(bare.classList.contains("wb-dialog--structured")).toBe(false);
    expect(bare.querySelector(":scope > .nurture-pc")).toBeTruthy();
    unmount();
  } finally {
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }
});
