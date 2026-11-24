# web-workbench

Scenario-agnostic **web workbench UI kit** — the presenter layer for a workflow's
web surface. Contracts (types) + presentational React components for the Scene
paradigms; a host scenario writes *adapters* that map its own view-models onto
the contracts, and the components render them. No domain vocabulary lives in the
kit ("lock the chrome, vary the content").

This mirrors the host-runtime template: a host project depends on this **published**
package (GitHub Packages — see Install below), then implements its own adapters + data —
same way it implements handlers/policies against `workflow-contracts`.

> **Read [PARADIGMS.md](./PARADIGMS.md) first.** It is the spec behind the components:
> the 6 Scene paradigms, which component renders each, and the 6 iron rules (e.g.
> *a dashboard's to-dos are rows, never cards* — use `<Hub>` and the wrong thing is
> unreachable). The components ship the rules; this is why.

> **Read [MOTION.md](./MOTION.md) before you animate anything.** The kit ships motion
> tokens but the decision gate is what keeps a product from accumulating motion nobody
> asked for — including when the answer is "no motion". It also covers the two
> reduced-motion traps the kit itself fell into.

### The rules that ship with the kit

**They ship literally — since 0.12.1 the contracts are inside the published tarball**, so
a consumer reads them at `node_modules/@willyu1007/web-workbench/MOTION.md` and the links
below resolve there too. Before 0.12.1 `files` was `["dist"]`: the kit governed consumers
with a set of documents none of them could open, and every link in this table was dead the
moment it arrived in `node_modules`. Point agents and reviewers at those paths.

Note the split: rows about *changing* the kit reference `tokens/…`, which is source-side and
still not published — consumers do not change token values, they consume them.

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
| **Hub paradigm** | `<Hub modules={…}/>` — aggregation台 renderer; structure is component-locked (to-dos = rows, per-workflow stats, topbar filter) |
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

## Weekly range support (0.27.0-t131.2)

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

Published to **GitHub Packages** as `@willyu1007/web-workbench`. GitHub Packages requires a
token even for public packages, so a consumer configures two `.npmrc` entries:

- **Project `.npmrc`** (scope → registry; no secret, commit it):

  ```
  @willyu1007:registry=https://npm.pkg.github.com
  ```

- **`~/.npmrc`** (auth token; keep out of the repo — a `read:packages` token is enough):

  ```
  //npm.pkg.github.com/:_authToken=YOUR_TOKEN
  ```

Then add the dependency and import the styles once at the app root:

```bash
pnpm add @willyu1007/web-workbench@^0.13.0
```

```ts
import "@willyu1007/web-workbench/styles/index.css";
```

> **Fonts are host-provided.** The kit ships the family *stacks* but does not load the
> webfont files (no third-party `@import`). Load them once host-side — `next/font` is the
> recommended, self-hosted path — and map them onto the `--font-*` tokens. Full recipe:
> [TYPOGRAPHY.md → Fonts (host-provided)](./TYPOGRAPHY.md#fonts-host-provided).

> **0.24.1 (visual).** `<EntryHeading>` wraps a long aside under the title
> instead of breaking both into columns; `<EntryAlert>` stacks a round warning
> mark above its title. No API change.

> ⚠️ **Upgrading to 0.24.0 (visual, one removal).** `<EntryFrame>` moves from the
> navy canvas to the paper ground shared with the unified sign-in page: cream
> canvas, lowercase two-colour `morethan` wordmark (exposed as `role="img"` named
> `morethan`), serif title, white choice cards, and the portal's orange route.
> The unused `brand` prop is removed. Slots and recipes are unchanged.

> ⚠️ **Upgrading to 0.22.0 (additive).** Pre-shell `<EntryFrame>` at
> `@willyu1007/web-workbench/entry`: full navy-700 canvas, `MORETHAN | {scene}`,
> empty accessory slot, heading/aside, alert, two-column actions, and choice rows.
> Not a seventh Scene paradigm and not `.wb-centered`. Scene `ActionButton`
> primary stays navy.

> ⚠️ **Upgrading to 0.18.0 (additive).** `.mt-value-label` joins `.mt-field-label` —
> same appearance, different job: one names a control, the other names a displayed
> value. Together they replace `.mt-label`, which covered both. Note neither is
> `.mt-caption`: that role is a Latin eyebrow whose uppercase is a no-op in CJK.

> ⚠️ **Upgrading to 0.17.0 (additive, one deprecation).** The form field label class
> is now `.mt-field-label`. `.mt-label` still works and is styled identically — it is
> deprecated for that use, not removed — it collided in meaning with the `label` type
> role (14px control text). Move the labels that sit inside an `.mt-field`; leave the
> ones captioning a value or a list, which `.mt-field-label` would mis-describe. See [DECISIONS.md](./DECISIONS.md) D-A11.

> ⚠️ **Upgrading to 0.16.0 (additive).** `FormGroup` gains `columns?: 1 | 2 | 3`,
> wiring the grid CSS the kit already shipped. Use it instead of writing
> `.wb-form__row--3` by hand — that class is a modifier and sets no `display`, so
> alone it silently stacks. Multi-select and searchable-select were assessed and
> deliberately NOT added; see [DECISIONS.md](./DECISIONS.md) D-A13.

> ⚠️ **Upgrading to 0.15.x (no runtime change).** The kit has a test harness —
> vitest + testing-library, 57 tests across the five stateful components, all
> mutation-checked. `prepublishOnly`
> and CI now run it, so a failing component cannot ship. Nothing in `dist/` changed;
> tests are source-side and stay out of the tarball. This describes the original
> harness; the current bounded core and retired coverage are in [TESTING.md](./TESTING.md).

> ⚠️ **Upgrading to 0.14.0 (additive).** The Form paradigm finally has a component:
> `<FormFrame>` at `@willyu1007/web-workbench/form` — one guided column, required
> fields and declarative constraints, validate → submit, works in a page or a Drawer.
> Use it instead of `SettingsFrame` for create/edit; that one is for settings and has
> no notion of required. The field kinds moved to a shared `contracts/field.ts`, but
> every `Settings*` type name is preserved as an alias, so nothing breaks.

> ⚠️ **Upgrading to 0.13.0 (additive).** Two things arrive, neither breaking. A `label`
> role (14px / 1.43) for control text — button faces, field text, nav rows — as
> `--label-size` / `--label-lh`; the kit's own seven control sites now read it, at the
> same 14px they already were. (0.13.0 also shipped a `.mt-label` class; 0.13.1 removes
> it — `components.css` already owned that name for the form field label, so the new
> class lost the cascade and never applied. Nothing rendered differently either way.) And
> `@willyu1007/web-workbench/brand` exports the five brand colors as JS constants for
> places that cannot hold a `var()` — a Next `themeColor`, a manifest, an email. Use
> `brand.canvas` instead of hardcoding a hex; see [GOVERNANCE.md](./GOVERNANCE.md).

> ⚠️ **Upgrading to 0.12.0 (one small visual change).** Disabled opacity was split
> across the kit — 0.5 on buttons and actions, 0.55 on the date button and the
> expandable text field. All four now read `--state-disabled-opacity`, unified on the
> reference value 0.5, so those two controls render slightly more faded when disabled.
> Nothing else moves. Overriding the variable retunes all disabled states at once.

> ⚠️ **Upgrading to 0.11.0 (no value change).** Tokens now have a machine-readable
> source: `tokens/base.json` generates `src/styles/tokens.css`. All 114 custom
> properties keep their exact names and values — the shipped CSS differs only in
> comment wording and alignment. Nothing to do but re-pin. If you contribute to the
> kit, edit the JSON and run `pnpm tokens`; `build` refuses a stale CSS artifact.

> ⚠️ **Upgrading to 0.10.0 (small behavior fixes).** Reduced motion now also stops the
> mobile sidebar slide — it was moved by `transition`, which the old
> `animation: none` block never reached, making a 280px sweep the one vestibular
> motion that ignored the user's preference. The filter chip no longer uses
> `transition: all`, so its font-weight change snaps instead of tweening (it was
> reflowing the chip). Ships [MOTION.md](./MOTION.md) and
> [INTERACTION.md](./INTERACTION.md). No API change; nothing to do but re-pin.

> ⚠️ **Upgrading to 0.9.0 (lint only, no runtime change).** The shipped lint presets now
> also ban color literals, raw shadows, and `transition: all` — previously they covered
> typography only. Nothing in `dist/` that ships to the browser changed. Adopting may
> surface existing violations in your CSS: fix them, or register them with an owner and an
> expiry using the new debt gate ([GOVERNANCE.md](./GOVERNANCE.md)). Measured on the two
> live consumers: 0 and 3 violations respectively. Also fixes a preset bug — a quoted
> inline-style key (`"fontSize": "14px"`) silently bypassed the typography lock.

> ⚠️ **Upgrading to 0.8.0 (visual, no API change).** The nine neutral tokens (ink 1–5,
> cream, sand, sand-2, stone) and `--scrim` were restored to the morethan reference
> values — the previous warm family was unrecorded drift from an outside lineage (full
> record: [DECISIONS.md](./DECISIONS.md)). Text renders slightly cooler and surfaces
> slightly lighter across every screen; no selector, class, contract, or export changed.
> Nothing to do beyond re-pinning, unless you overrode a neutral token — then re-check it
> against DECISIONS.md.

> ⚠️ **Upgrading from 0.6.x (breaking).** 0.7.0 removed the built-in Google Fonts `@import`.
> If you upgrade and change nothing else, every Latin face silently falls back to a system
> font (Manrope → system sans, Source Serif 4 → Georgia, JetBrains Mono → Menlo, Caveat →
> cursive). To keep the intended type, wire the faces host-side per the recipe above **before**
> shipping. Nothing else in 0.7.0 is breaking.

> **Loading states.** Give each App Router route segment a `loading.tsx` that renders
> `<SceneSkeleton/>`. It's server-safe and mirrors the Scene layout, so a nav click paints
> an instant on-brand placeholder instead of freezing on the previous page until the
> server responds.

> Full publish + auth runbook: [PUBLISHING.md](./PUBLISHING.md). For token-free public
> installs, publish to npmjs.com instead (GitHub Packages always needs a token).

## Use

1. **Write an adapter** mapping your view-model → a contract, and render the component.
   Prefer grouped public entries so host route chunks only pull the surface they use:

   ```tsx
   import { InsightCard, type InsightModel } from "@willyu1007/web-workbench/insight";

   const model: InsightModel = insightToCard(myReport); // your adapter
   return <InsightCard model={model} />;
   ```

   Available grouped entries: `primitives`, `shell`, `feedback`, `list`, `insight`,
   `settings`, `hub`, `queue`, `record`, and `entry`. The root package entry remains for
   legacy consumers, but new code should avoid it.

   See [`examples/education-adapters`](./examples/education-adapters) for worked adapters
   (Insight readout, table status resolution).

2. **Framework-agnostic router adapter** ([`src/components/nav.tsx`](./src/components/nav.tsx)):
   Every kit component consumes `Link`, `usePathname`, `useActiveRoute`, and `useNavigate`
   through `WorkbenchRouterContext` — core entries carry **zero `next/*` imports** and mark
   `next` as an optional peer dependency.

   - **Next.js (App Router) hosts (`The-Education`, `The-Nurture`, …)** — wrap your root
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

   > ⚠️ **Upgrading to `0.28.0-zinc.34+` in Next.js apps:** mount
   > `<NextWorkbenchRouterProvider>` in root `app/layout.tsx`, otherwise kit links fall back
   > to full-page `<a>` reloads and `usePathname()` stops tracking App Router transitions.
   > In addition, the kit's exported `Link` now takes standard `WorkbenchLinkProps`
   > (`href: string` + HTML anchor attributes) instead of re-exporting `next/link` directly;
   > consumer code needing Next-specific props (`prefetch`, `replace`, URL objects) should
   > import `Link` from `"next/link"` directly.

## Governance (carried from the source design system)

- **Status is pre-resolved**: a scenario maps its status vocabulary → `{ tone, label }`
  upstream (single tone source). `EntityCard`/`EntityRow`/`CellStatus` never see raw status
  strings, so the kit stays domain-free.
- **Tone = signal, not decoration**: figures default to ink; only flagged values color.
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

## Not yet in the kit (extract next if needed)

- **`format` util** — date/relative helpers are adapter-side (and need a host "today").

## Menu correction candidate 0.27.0-t131.3

Context-menu Escape restores the original initiating element under React StrictMode
effect replay. Disabled menu items use the shared disabled-opacity token and do not
receive hover highlighting. No new menu variant or consumer styling is required.

## Modal menu correction candidate 0.27.0-t131.4

Context menus mount in their own native dialog instead of the inert page behind
it. Page-level context menus keep their body portal. The public API, keyboard
navigation, dismissal and viewport avoidance remain unchanged.

## Trigger menus inside scrolling content

Use `<Menu portal label="Actions" trigger={…}>…</Menu>` when a trigger menu must
escape an ancestor's scroll clipping. The popup mounts in its own native dialog
or the document body, follows its trigger on scroll/resize, and stays within the
viewport. Selection restores focus to the trigger before a consumer dialog opens.

Trigger menus remain inline by default, preserving existing ancestor-scoped popup
styles. A portalled popup uses the shared menu styles; it is outside those ancestor
selectors.
