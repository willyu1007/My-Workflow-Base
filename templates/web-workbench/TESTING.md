# Workbench tests

Run from `templates/web-workbench` in the source checkout. The package has a separate lockfile.

```sh
pnpm install --ignore-workspace --frozen-lockfile
pnpm test
pnpm typecheck
pnpm tokens:check
```

From the repository root, `pnpm test:workbench` runs the component suite and `pnpm verify:workflow-contracts` includes it in the full checks. The package's `prepublishOnly` runs tests before the build.

| Group | What must keep working |
| --- | --- |
| BA-30–32 | Empty required fields prevent submission, a valid form passes the entered values and a failed settings save preserves edits and dirty state. |
| BA-33–36 | A Drawer takes and restores focus, Escape closes only its nested Dialog, a Queue row opens its own details, and the Select keyboard and listbox stay linked. |
| BA-41–43 | Controlled selection skips disabled choices, recovers focus without changing the value and activates on Enter or Space. A cross-year week keeps spans, editors and navigation. |
| Switchers and Sidebar | Scenario and identity menus manage focus and release listeners. Registration changes, highlight expiry, pointer dismissal, switching and the mobile drawer have distinct checks. |
| Toast | The error action is reachable and invokes the callback. Parsed stylesheet declarations preserve the palette and action treatment. |

Vitest imports `src/` directly. jsdom supplies the DOM, with dialog methods stubbed in the focus tests. Verify layout, top-layer ordering, real keyboard behavior and host integration separately in a browser. The published package contains built output and guides. Test sources stay in the repository.
