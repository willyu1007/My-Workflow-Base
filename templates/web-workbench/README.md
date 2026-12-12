# web-workbench

Hosts map their view models to typed contracts. The kit renders shared workbench components and owns their keyboard, focus and visual behavior. Start with [PARADIGMS.md](./PARADIGMS.md) to choose a Scene.

The package ships built code, styles and these guides. Paths under `src/`, `tokens/` and `examples/` refer to the source checkout.

| Read when | Doc |
| --- | --- |
| Laying out any screen | [PARADIGMS.md](./PARADIGMS.md) — the 6 Scene paradigms + 6 iron rules |
| Adding animation, transitions, or gestures | [MOTION.md](./MOTION.md) · [INTERACTION.md](./INTERACTION.md) |
| Wiring fonts, or touching type | [TYPOGRAPHY.md](./TYPOGRAPHY.md) — the scale, the host font recipe, and how to verify faces actually render |
| Wiring lint, or hitting a lint error | [GOVERNANCE.md](./GOVERNANCE.md) — what is locked, why, and the debt gate |
| Changing a token value | `tokens/base.json` — the source; `src/styles/tokens.css` is generated, never hand-edited |
| Needing a color where `var()` is impossible (meta tag, manifest, email) | `@willyu1007/web-workbench/brand` — see [GOVERNANCE.md](./GOVERNANCE.md) |
| Changing a **motion** token, or adding one | `tokens/motion-role-lock.json` — durations and curves are the platform host's roles under kit names; `pnpm tokens:check` fails on drift *and* on a new motion token nobody classified. See [DECISIONS.md](./DECISIONS.md) D-A10 |
| Wondering why a token has the value it has | [DECISIONS.md](./DECISIONS.md) |
| Changing a component, or adding one | [TESTING.md](./TESTING.md) — `pnpm test`; the suite runs against `src/` and gates publish |

## What's inside

| Layer | Files |
| --- | --- |
| **Contracts** (`src/contracts`) | `CardModel` · `RowModel` · `TableModel` · `InsightModel` · `WorkflowModule`/`AttentionItem` (Hub) |
| **Scene shell** | `Scene` + `SceneSkeleton` (loading placeholder) + app shell/navigation chrome |
| **Primitives** | `StatStrip`/`Stat` · `Section` · `EmptyState` · `Meter` · `icons` · `tabs` · `StatusBadge` · `WeekTable` |
| **Hub paradigm** | `<Hub modules={…}/>` — aggregation view; structure is component-locked (to-dos = rows, per-workflow stats, topbar filter) |
| **List paradigm** | `EntityCard` · `EntityRow` · `EntityTable` + cell kit (`CellIdentity`/`CellMetric`/`CellProgress`/`CellStatus`) · `ListView` (whole Scene container) · `SelectionList` (embedded controlled choice pane) |
| **Insight paradigm** | `InsightCard` (narrative → breakdown → overview, one hairline + whitespace) |
| **Queue paradigm** | `Queue` (rows + trailing action → right `Drawer`; shape is component-locked) |
| **Record paradigm** | `Record` (intro + tabs + top-right action + `Drawer`; shape is component-locked) |
| **Form paradigm** | `FormFrame` (single guided column, required + declarative constraints, validate → submit) · shared `Field` schema |
| **Pre-shell entry** | `<EntryFrame>` — paper gate outside AppShell; brand + empty accessory slot + heading / actions / choices. Not a seventh Scene paradigm. |
| **Styles** | `tokens.css` · `components.css` · `workbench.css` · `entry.css` · `selection-week.css` |

### Embedded selection and weekly tables

`SceneNav` keeps its existing pathname matching unless the consumer supplies
`activeHref`. That optional value selects only the exact item href, including
query parameters; the consumer owns query interpretation and every link retains
its full destination. An explicit empty or unmatched value selects no item.
Use `appearance="navy"` for a primary navy selection with white text and counts;
omitting it preserves the surface selection. These remain links with native
keyboard navigation, not a separate tab-panel state owner.

`SelectionList` comes from `/list`. The consumer owns `items`, `selectedId` and
`onSelect`; moving keyboard focus never selects. The optional toolbar separates
`filter` from `accessory`; `expanded` gives that accessory the whole bar without
owning a search value. Use `appearance="plain"` inside another popup. Menu-bearing
chrome remains unclipped; only the rows scroll. Row content is non-interactive.

`WeekTable` comes from `/primitives`. Pass seven consecutive `YYYY-MM-DD` dates
and explicit navigation callbacks. Its title and date headers use those same
dates without reading the current clock. `navigation.range` makes that same range a week-picker trigger; `showDayNumbers={false}` keeps weekday headings without a second numeric line. Cells must cover the entire two-dimensional grid exactly once. `span` covers
consecutive dates and `rowSpan` covers consecutive rows; omit cells already covered
by an earlier row. Overlap, holes and out-of-bounds ranges are rejected. `narrow` controls width only. A day's `action`
is an additional control beside the generated date, such as an existing `Menu`. Use `Menu compact` for icon triggers in narrow day
headers; it keeps a 24px target without changing the popup or default Menu size.

`Menu mode="context"` accepts controlled `open`/`onOpenChange` and viewport `point: {x, y}`.
It uses the pointer (or keyboard target) position, flips at edges, and clamps to
the viewport. Its portal shares outside-click, Escape and item-click dismissal
with trigger menus; enabled menuitems support arrow/Home/End navigation and Escape
restores the initiating element. Inside a native dialog, the context-menu portal
stays in that dialog so its items remain interactive. Consumers provide actions
and permissions.

Cell `content` retains its own input/editor semantics. For an editor that owns
the whole cell, pass `fill: true` with one root element: the shared stylesheet
fills the cell and supplies density-specific padding. Other content is padded
by the wrapper. `density="compact"` supplies the bounded scroll and sticky header
and footer; `regular` lets multiline content grow. Neither component knows any
domain permission, category, save command or scheduling rule.

`ToastProvider` also accepts optional `durationMs`, preserving the existing
consumer extension without requiring a patch of the next package release.
Feedback issued in a native modal joins that dialog, retaining viewport-fixed
placement and interactive dismissal. When the dialog closes, pending feedback
returns to the remaining modal or the provider's ordinary page position.

## Weekly range support

`WeekTable` accepts vertical `rowSpan`, an optional clickable `navigation.range`,
and `showDayNumbers={false}`. Span occupancy is validated in both dimensions.
`Menu` supports pointer-positioned controlled context menus with viewport avoidance.
`SelectionList` accepts controlled `selectedIds` for multiple choices and
`maxVisibleRows` for a bounded, scrollable picker; focus movement never selects.
Existing single-selection, navigation and trigger behavior retain their defaults.
For a controlled range, selected cells may pass `selectionEdges` (`top`, `right`,
`bottom`, `left`). The kit supplies the light selection fill and draws only those
outer edges; consumers compute the edges from their own range. Omit the property
to retain the existing independent-cell selection. The border presentation adds no
event target and leaves native editors, row spans and column spans intact.

## Install

Follow [PUBLISHING.md](./PUBLISHING.md#consume-from-the-registry) for registry setup and the exact package version. Import the stylesheet once at the application root.

```ts
import "@willyu1007/web-workbench/styles/index.css";
```

- The host loads its own fonts. Follow [the font setup](./TYPOGRAPHY.md#fonts-host-provided) and map the families to `--font-*`.
- Use `SceneSkeleton` in a route's `loading.tsx` for pending navigation.
- Use `FormFrame` with `FormGroup.columns` for create and edit flows. `SettingsFrame` preserves unsaved preferences. Both use the shared field contracts. Use `.mt-field-label` for controls and `.mt-value-label` for read-only values.
- `EntryFrame` is the pre-shell sign-in or choice screen. Use its heading, alert and action slots. Remove the obsolete `brand` prop when migrating.
- Use `@willyu1007/web-workbench/brand` for colors outside CSS. Run `pnpm tokens:check` in the kit checkout to verify generated styles.

## Use

1. **Write an adapter** mapping your view-model → a contract, and render the component.
   Prefer grouped public entries so host route chunks only pull the surface they use:

   ```tsx
   import { InsightCard, type InsightModel } from "@willyu1007/web-workbench/insight";

   const model: InsightModel = insightToCard(myReport); // your adapter
   return <InsightCard model={model} />;
   ```

   Available grouped entries: `primitives`, `shell`, `feedback`, `list`, `insight`,
   `settings`, `form`, `hub`, `queue`, `record`, and `entry`. The root package entry remains for
   legacy consumers, but new code should avoid it.

   See `examples/education-adapters` for worked adapters
   (Insight readout, table status resolution).

2. **Framework-agnostic router adapter** (`src/components/nav.tsx`):
   Every kit component consumes `Link`, `usePathname`, `useActiveRoute`, and `useNavigate`
   through `WorkbenchRouterContext` — core entries carry **zero `next/*` imports** and mark
   `next` as an optional peer dependency.

   - **Next.js App Router hosts** — wrap your root
     `app/layout.tsx` once with `<NextWorkbenchRouterProvider>` from
     `@willyu1007/web-workbench/next`:

     ```tsx
     // app/layout.tsx
     import { NextWorkbenchRouterProvider } from "@willyu1007/web-workbench/next";

     export default function RootLayout({ children }: { children: React.ReactNode }) {
       return (
         <html lang="zh-CN">
           <body>
             <NextWorkbenchRouterProvider>{children}</NextWorkbenchRouterProvider>
           </body>
         </html>
       );
     }
     ```

   - **Vite / SPA / Remix / TanStack Router hosts** — wrap your app root with
     `<WorkbenchRouterProvider adapter={{ Link, usePathname, navigate }}>` from
     `@willyu1007/web-workbench/shell` (or root). Without a provider, the kit falls back to
     plain `<a href>`, `window.location.pathname`, and `window.location.assign(href)`.

   The exported `Link` accepts an `href` string and standard anchor attributes.
   For `prefetch`, `replace` or a URL object, import `Link` directly from `next/link`.

## Governance (carried from the source design system)

- **Status is pre-resolved**: a scenario maps its status vocabulary → `{ tone, label }`
  upstream (single tone source). `EntityCard`/`EntityRow`/`CellStatus` never see raw status
  strings, so the kit stays domain-free.
- Use ink for unflagged values and reserve semantic colors for status.
- **Controlled variants only**: scenarios tune via enumerated knobs (`emphasis`, `primary`
  kind, column defs) drawn from the token palette — never custom colors or layout.

## Design-value contract (enforced)

All type **and color** come from tokens (`tokens.css`) — never hardcode
`font-size` / `font-weight` / `font-family`, and never write a color literal
anywhere, including inside a custom property. App-authored text uses a semantic
class (`.mt-h1`…`.mt-caption`, `.mt-body`, `.mt-small`, `.mt-code`) or a scale
token; everything structured uses the kit's components (which carry their own
tuned type). This keeps every project on the kit visually identical. Wire the
shipped lint presets into CI:

```jsonc
// .stylelintrc.json — bans literal font, color, shadow, and `transition: all`
{ "extends": ["@willyu1007/web-workbench/stylelint"] }
```

```js
// eslint.config.js — bans LITERAL inline font/color values in JSX
//                     (var(--…) tokens + dynamic expressions are allowed)
import workbenchDesign from "@willyu1007/web-workbench/eslint";
export default [ ...workbenchDesign, /* …your config */ ];
```

Adopting on a codebase that is not clean yet? Register the remainder with an
owner and an expiry rather than weakening the rule — see the debt gate in
[GOVERNANCE.md](./GOVERNANCE.md).

What each rule blocks and why, the measured adoption cost, and the debt
mechanism: [GOVERNANCE.md](./GOVERNANCE.md). The scale table and a migration
cheatsheet: [TYPOGRAPHY.md](./TYPOGRAPHY.md). Why the token values are what they
are: [DECISIONS.md](./DECISIONS.md).

## Context menus

Escape restores the initiating element even during React StrictMode effect replay.
Disabled items use the shared opacity token and ignore hover. A context menu opened
inside a modal mounts in that native dialog. Page menus use the document body.

## Trigger menus inside scrolling content

Use `<Menu portal label="Actions" trigger={…}>…</Menu>` when a trigger menu must
escape an ancestor's scroll clipping. The popup mounts in its own native dialog
or the document body, follows its trigger on scroll/resize, and stays within the
viewport. Selection restores focus to the trigger before a consumer dialog opens.

Trigger menus remain inline by default, preserving existing ancestor-scoped popup
styles. A portalled popup uses the shared menu styles; it is outside those ancestor
selectors.
