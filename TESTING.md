# Core verification

Run the complete local verification with:

```sh
pnpm install --frozen-lockfile
pnpm --dir templates/web-workbench install --ignore-workspace --frozen-lockfile
pnpm verify:workflow-contracts
```

The Workbench has its own lockfile. `pnpm test` runs the four test commands below. `pnpm verify:workflow-contracts` also runs type checks, canonical reference lint, consumer boundaries, source identity and UI token checks.

| Command | Coverage |
| --- | --- |
| `pnpm test:runtime` | Host registration, trusted dispatch and command boundaries |
| `pnpm test:scenario` | Starter handoff and Owner API replay |
| `pnpm test:conformance` | Published schema compilation, behavior samples, distribution and fresh Starter |
| `pnpm test:workbench` | [Component behavior, keyboard and focus](templates/web-workbench/TESTING.md) |

| IDs | Guarantee | Location |
| --- | --- | --- |
| BA-01–07 | Module registration/dispatch and one refs-only command rejection boundary | `templates/host-runtime/packages/workflow-runtime/src/validation/` |
| BA-08–20 | Invocation, binding, subject context, safe presentation and action recovery | [Scenario contracts](conformance/tests/scenario-contracts.test.mjs) |
| BA-21–27 | Protected preparation, commit, lease and current authority | [Protected interaction](conformance/tests/scenario-protected-interaction.test.mjs) |
| BA-28–29 | Starter handoff and idempotent Owner API | `templates/scenario-module/tests/` |
| BA-30–36 | Required form, failed save, focus, row selection and keyboard interaction | `templates/web-workbench/tests/` |
| BA-37–40 | Immutable distribution identity, fresh Starter startup and a scenario fork rejection | `conformance/tests/` and `conformance/scripts/check-consumer-boundaries.test.mjs` |
| BA-41–43 | Controlled selection-pane keyboard/focus recovery and a cross-year seven-day editable table | `templates/web-workbench/tests/` |
| BA-44–46 | Installed CI command, logical path identity and truncated Git input | [Lock](conformance/tests/verify-integration-lock.test.mjs) and [source](conformance/tests/workflow-contract-source.test.mjs) |

## Reading results

Each permanent case protects a distinct boundary. Keep inputs explicit and justify new matrices or fixture replays. The Workbench also exercises both switchers, the mobile drawer and Toast actions, so the highest BA identifier is not a case count. Report actual discovery, passes, failures, skips and time per runner. Keep installation time and static artifact checks separate.

[Schema compilation](conformance/scripts/check-federation-schemas.mjs) resolves all published references. The selected cases check schema and codec behavior separately. A structurally valid request can still fail semantic validation. Detached signatures, production expiry decisions, persistence and authorization require checks by the consuming owners.

The [Starter test](conformance/tests/cli-entrypoints.test.mjs) clears old Starter output in this checkout, packs fresh packages, extracts them into an isolated consumer and starts via package exports. Avoid running it alongside builds of the same workspace. Retired exhaustive suites stay out of verification, nightly and manual commands.
