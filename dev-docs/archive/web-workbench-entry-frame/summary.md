# T-006 web-workbench-entry-frame — summary

## Goal and outcome

Institution workbench login sat outside `AppShell` and the six Scene paradigms. This task shipped scenario-neutral pre-shell `<EntryFrame>` in `templates/web-workbench` and published `@willyu1007/web-workbench` `0.22.0` so consumers compose unsigned, blocked, and ready gates from one locked frame while owning copy, auth mapping, opening, apply, and developer items.

Adopted in `The-Nurture` `/entry` pinned to `0.22.0` (unsigned, signed-in, unavailable, and retry flows verified; sibling source-hash pins sealed).

## Delivered capability

Grouped export `@willyu1007/web-workbench/entry`: `EntryFrame`, `EntryHeading`, `EntryNotice`, `EntryAlert`, `EntryActions`, `EntrySubmit` (native submit or `href`), `EntryChoice`, `EntryQuiet`, and `EntryAccessory`. Live composition rules live in `PARADIGMS.md` and `templates/web-workbench/README.md`.

## Decisions that still matter

- Pre-shell chrome beside `AppShell`, NOT a seventh Scene; do not reuse cream `.wb-centered`.
- Flat `--mt-navy-700` canvas only (no texture, gradient, grain, vignette, or grid without a new kit decision).
- No auth enum, environment read, or developer command in the kit.
- Dark actions use `.wb-entry__action--accent|ghost|quiet` and must not alter Scene `.wb-action--primary`. `EntrySubmit` exists because `ActionButton` is `type="button"` only.
- `accessory` renders empty unless supplied by the consumer; apply/opening actions stay in consumer body.
- Mapped to Feature `F-003`, Milestone `M-002` (not closed `F-002`).

## Relationships

- Derived from `T-004` (`ui-kit-convergence` / `F-002`).
- Maps to Feature `F-003`, Milestone `M-002`.

## Deployment changes not yet confirmed

- None. (`@willyu1007/web-workbench` `0.22.0` published and pinned by `The-Nurture`.)

## Checks taken over

- None.

## Known limitations

- Kit vitest on Node 20 fails to start jsdom 30 (`webidl.util.markAsUncloneable`); publish and structure suite (`9` files / `83` tests) ran on Node 25.3.0. `tsconfig.json` had a pre-existing `node:fs` test typing gap (`tsconfig.build.json` passes cleanly).
