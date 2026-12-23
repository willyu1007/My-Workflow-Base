# Motion contract

Authority: this doc + [INTERACTION.md](./INTERACTION.md) > `tokens.css` + [DECISIONS.md](./DECISIONS.md) > platform conventions. Use motion tokens only (`--t-fast`, `--t-base`, `--t-slow`, `--ease-out`, `--ease-spring`, `--wb-reveal-*`).

## Decision gate ("no motion" is valid)

| Gate | Reject when | Continue when |
|---|---|---|
| Frequency | Delays typing, navigation, or streaming | Occasional or immediate feedback |
| Purpose | Decoration only | Feedback, state change, spatial continuity |
| Safety | Implies consent/completion/permission before confirmed | Visualizes confirmed transition |
| Accessibility | Meaning depends on motion or lacks reduced-motion path | Calm equivalent preserves meaning |
| Performance | Unbounded/expensive unmeasured properties | Named, bounded properties |

## Required behavior
- Respond without avoidable delay; rapidly repeated/gesture transitions must be interruptible from current state.
- Enter/exit paths stay spatially consistent.
- **No `transition: all`** (enforced by stylelint preset, [GOVERNANCE.md](./GOVERNANCE.md)); prefer `transform` / `opacity`.
- Gate hover motion by pointer capability ([INTERACTION.md](./INTERACTION.md)).
- Under `prefers-reduced-motion: reduce`, remove spatial travel/bounce/overshoot while preserving state arrival. Audit **both** `animation` and `transition` (kit covers scene reveal, toast, drawer, overlay, skeleton shimmer, nav status pulse, mobile sidebar).
- Motion never authorizes actions or delays errors/warnings/cancellation.

## Token ownership (`tokens/motion-role-lock.json`)
Durations/curves mirror `My-Chat` `ui/tokens/base.json` `motion.*` (enforced by `pnpm tokens:check` / `build`; fails on drift and on unclassified motion tokens). Retuning requires updating upstream host first, then re-pinning. See [DECISIONS.md](./DECISIONS.md) D-A10.

## Review evidence (beyond hover tint)
Record location/state change, purpose/frequency, token roles, interrupt/cancel/reverse behavior, reduced-motion result, perf evidence (if hot/layout-affecting), and confirmation that no sensitive action depends on motion.
