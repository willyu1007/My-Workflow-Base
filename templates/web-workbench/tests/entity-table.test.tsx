import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { EntityTable } from "../src/components/entity-table.js";

it("opens the sorted row and leaves nested actions and keyboard activation independent", async () => {
  const user = userEvent.setup();
  const open = vi.fn();
  const manage = vi.fn();
  render(<EntityTable<string> model={{
    rows: ["B", "A"], rowKey: id => id, onRowOpen: open,
    columns: [
      { key: "id", label: "姓名", sortable: true, sortValue: id => id, render: id => <span>{id}</span> },
      { key: "action", label: "操作", render: id =>
        <button onClick={() => manage(id)}><strong>操作 {id}</strong></button> },
    ],
  }} />);
  await user.click(screen.getByRole("button", { name: "姓名" }));
  const row = screen.getAllByRole("row")[1]!;
  expect(row.textContent).toContain("A");
  await user.click(screen.getByText("A"));
  expect(open).toHaveBeenCalledWith("A");
  await user.click(screen.getByText("操作 B"));
  await user.keyboard("{Enter}");
  expect(manage).toHaveBeenCalledTimes(2);
  expect(open).toHaveBeenCalledTimes(1);
  row.focus();
  await user.keyboard("{Enter}");
  expect(open.mock.calls).toEqual([["A"], ["A"]]);
});
