# Scene Paradigms — the rules that ship with the kit

The kit gives you **bricks** (components + tokens). These are the **rules** that turn
bricks into a coherent product. Any new scenario picks from the fixed paradigms below —
it does not invent layouts. The components are built so the right structure is the easy
(often the only) one; this file is the spec behind that.

## Mental model: letters → words → sentences

- **Letters** = `Scene` shell + primitives (`StatStrip`/`Stat`/`Section`/`EmptyState`/`Meter`,
  `icons`, `StatusBadge`, `Menu`, `TopbarPortal`).
- **Words** = the 6 paradigms below — fixed "postures" assembled from the letters.
- **Sentences** = your scenario. You write *adapters* that map your view-models onto the
  contracts; the components render them. No domain vocabulary lives in the kit.

## The 6 paradigms — and which component renders each

| Paradigm | Mind-set | Render with | Hard rule |
| --- | --- | --- | --- |
| **Hub** (概览台) | "What do I act on today?" | **`<Hub modules={…}/>`** | To-dos are **`EntityRow` rows, never cards**. Stats = per-workflow `StatStrip`. Filter + quick-actions live in the **topbar** menu, not the body. |
| **List** (列表) | "Browse a kind of object, pick one." | **`<ListView present={…}/>`** + a presentation: `EntityCard` (live objects), `EntityTable` (compare/sort), `EntityRow` (directory) | Filter is a **topbar dropdown**; whole card/row → detail. |
| **Queue** (队列) | "Work a pile down, one by one." | **`<Queue items={…}/>`** | Rows with a trailing action button; inline button = 去做, and it opens a right-side `Drawer` — never a page jump. The component locks that shape. |
| **Record** (详情) | "See one object whole, act on it." | **`<Record intro={…} tabs={…}/>`** | Intro + required tabs, primary action top-right, sub-actions in a `Drawer`. The component locks that shape. |
| **Insight** (洞察) | "Read data + conclusion." | **`<InsightCard model={…}/>`** | Narrative → breakdown → overview; one hairline + whitespace; tone = signal only. |
| **Form** (表单) | "Create / edit one object." | **`<FormFrame schema={…}/>`** | Validate → submit → toast; whole page or in a `Drawer`. Not `SettingsFrame` — that has a section nav and a save bar and no required fields. |

## 6 iron rules (hold in every paradigm)

1. **Primary action is the one navy pill, right-aligned in the scene toolbar** (`<ActionButton kind="primary">`) — never the global topbar (identity only: scenario switcher + breadcrumb). Up to ~3 slots: 1 primary + ghost secondaries (`<ActionButton>`). Quick global create lives in the sidebar 「新增」. (The bold current breadcrumb IS the page title — never repeat it as a content heading.)
2. **Segmented = workflow-step nav; filter = a dropdown — both live in the scene toolbar (left), never the global topbar.** Never mix the two.
3. **Status always uses one semantic-tone source** — same color, same meaning, every screen.
4. **Affordance:** trailing `chevron` = 去看 (navigate); inline button = 去做 (act).
   A **card means "click to view detail"** — so an actionable to-do is a **row with a `cta`**, not a card.
5. **"Do one thing" always opens a right `Drawer`**, never a page jump — keep context.
6. **Stats are always a top `StatStrip`** (line-free; no tray/card/icon).

## Governance: lock the chrome, vary the content

- **Status is pre-resolved.** Your adapter maps your status vocabulary → `{ tone, label }`
  upstream. `EntityCard`/`EntityRow`/`CellStatus` never see raw status strings.
- **Tone = signal, not decoration.** Figures default to ink; only flagged values color,
  drawn from the `CardTone` palette — never custom colors.
- **Controlled variants only.** Tune via enumerated knobs (`emphasis`, `primary` kind,
  column defs, the `--nav-gap-*` tokens) — never new colors or bespoke layout.

> Rule of thumb: if you reach for `EntityCard` on a dashboard, stop — the Hub wants rows.
> Use `<Hub>`; it makes the wrong thing unreachable.

## Pre-shell chrome — not a seventh paradigm

Institution login sits **outside** `AppShell` and the six postures above. Render it
with **`<EntryFrame>`** (`@willyu1007/web-workbench/entry`).

- Pure Zinc canvas (`--bg-canvas`) with the portal's brand-orange route along the lower
  third — the same ground as the unified sign-in page. No card around the body.
  Do not reuse `.wb-centered`.
- Brand row is the two-colour lowercase `morethan` wordmark, then `| {scene}`.
  The scene label is required; the accessory slot stays empty unless the
  scenario passes children.
- The kit has no auth enum. The scenario maps unsigned / blocked / ready onto
  the same slots (heading, alert, two-column actions, choice rows, quiet row).
- The heading aside sits on the title row while it fits; otherwise it wraps whole
  under the title. The alert's mark sits above its title on the shared left edge.
- Entry actions are `.wb-entry__action*` (Cobalt accent pill, white ghost). Do not change Scene
  `ActionButton kind="primary"` (navy).
