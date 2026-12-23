# T-004 ui-kit-convergence — summary

## Goal and outcome

Made `templates/web-workbench` the ecosystem's visually authoritative, scenario-neutral web UI kit: repaired token-value drift against the adjudicated `morethan` reference, moved CSS variables under a machine-readable single source (`tokens/base.json` → `tokens/emit.mjs` → `src/styles/tokens.css` + `src/brand.ts`), shipped lint presets and design-debt tooling, documented typography/color/depth/motion/interaction/paradigm contracts, encoded six Scene paradigms in components, and added focused behavior tests for stateful components.

Completed and adopted by live consumers (`The-Nurture`, `The-Education`) with zero registered design debt and no project-local agent skill left in the UI kit surface.

## Delivered capability

- Token authority: `templates/web-workbench/tokens/base.json`, `tokens/emit.mjs`, `tokens/motion-role-lock.json`, generated `src/styles/tokens.css` and `src/brand.ts` (gated by `pnpm check:ui-tokens`).
- Visual governance: `templates/web-workbench/lint/` presets (`eslint.js`, `stylelint.cjs`, `design-debt.mjs`) and `GOVERNANCE.md`.
- Composition & contracts: six Scene paradigms and controlled variants in `src/contracts/`, `src/components/`, and `PARADIGMS.md` / `TYPOGRAPHY.md` / `MOTION.md` / `INTERACTION.md` / `TESTING.md`.
- Behavior evidence: focused stateful component suites under `templates/web-workbench/tests/`.
- Package surface: grouped exports in `templates/web-workbench/package.json` with top-level contract docs.

## Decisions that still matter

- Same-named shared token roles stay value-identical with `My-Chat` `ui/tokens/base.json` unless explicitly recorded in `templates/web-workbench/DECISIONS.md` or upstream `meta.deviations_from_source`.
- `tokens/base.json` is the single editable source; CSS custom property names are public API. Motion role mapping is locked via `tokens/motion-role-lock.json`.
- Fix kit defects upstream rather than via host chrome overrides. Do not import `data-ui` vocabulary into the workbench kit.
- Do not ship project-local agent skills inside the UI kit package.
- Add behavior tests when a component introduces state/interaction, not for stateless component counts.

## Relationships

- Sibling of `T-001` (workflow contracts & surface semantics); `T-006` derives from this task.
- Maps to Feature `F-002`, Milestone `M-002`.

## Deployment changes not yet confirmed

- None. (Published kit versions already adopted by consumers; later additive UI releases belong to separate tasks.)

## Checks taken over

- None.

## Known limitations

- Cross-repo token schema parity relies on pinned values and `motion-role-lock.json` checks; consumers run their own lint presets in CI.
