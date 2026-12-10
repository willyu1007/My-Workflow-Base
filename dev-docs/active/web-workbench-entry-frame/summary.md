# T-006 — Pre-shell workbench entry

## Goal and outcome

Institution workbench login sat outside `AppShell` and the six Scene paradigms. Hosts were
copying navy chrome. This task shipped scenario-neutral pre-shell `<EntryFrame>` in
`templates/web-workbench` and published it as `@willyu1007/web-workbench` `0.22.0`.

Consumers compose one frame for unsigned, blocked, and ready gates. The kit owns layout, tokens,
and slots. Copy, auth mapping, opening, apply, and developer items stay in the consumer. Nurture
`/entry` pins `0.22.0` and maps `sign_in` / `unavailable` / `signed_in`; those product rules live
in Nurture's workbench UI contract, not here.

## Delivered capability

Grouped export `@willyu1007/web-workbench/entry`: `EntryFrame`, heading/aside, notice, alert,
two-column actions, `EntrySubmit` (native submit or `href`), generic choice rows, quiet row, and
an optional labeled accessory disclosure. Live composition and the pre-shell rule are in
`PARADIGMS.md` and the package README.

## Decisions that still matter

- This is pre-shell chrome beside `AppShell`, not a seventh Scene. Do not reuse cream
  `.wb-centered`.
- Canvas is flat `--mt-navy-700` only. Texture, gradient, grain, vignette, and similar treatments
  were rejected after mock review; do not add them without a new kit decision.
- The kit has no auth enum, environment read, or developer command. Encoding `sign_in` /
  `unavailable` / `signed_in` here would teach the template host semantics.
- Dark actions are `.wb-entry__action--accent|ghost|quiet`. They must not change Scene
  `.wb-action--primary`. `EntrySubmit` exists because kit `ActionButton` is `type="button"` only.
- Accessory is empty until the consumer passes children. Ordinary mode renders nothing there.
- Apply and opening actions stay in the consumer body. Kit choice rows stay generic.
- Feature placement is F-003 under M-002, not the closed six-paradigm F-002.

## Relationships

- Derived from T-004 (kit convergence / F-002). This task adds pre-shell chrome without reopening
  that convergence.
- Maps to Feature F-003, Milestone M-002.

## Known limitation

Kit vitest on Node 20 cannot start jsdom 30 (`webidl.util.markAsUncloneable`). Publish and the
structure suite used Node 25.3.0.
