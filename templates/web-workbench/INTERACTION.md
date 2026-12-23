# Interaction contract

Behavior contract across input modes (authority: this doc + [MOTION.md](./MOTION.md) > `tokens.css` + [DECISIONS.md](./DECISIONS.md) > platform conventions). Use tokens only; local values need measured evidence + `DECISIONS.md` entry.

## Core rules
- Every gesture must be cancellable, reversible, or reachable via an explicit control.
- Use direct manipulation only when tracking continuously; preserve current value on interrupt; pass release velocity into settling toward valid visible targets only.
- Progressive resistance past boundaries; preserve focus, labels, error visibility, and reduced-motion preference.
- No new gesture/animation/material dependency without an explicit decision.

## Platform matrix

| Concern | Web | iOS | Android |
|---|---|---|---|
| Input | Keyboard, pointer, touch; check pointer capability before hover | Touch + accessibility actions | Touch, accessibility actions, system nav |
| Back/dismiss | Escape, history, close control, focus restoration agree | Platform nav/sheet dismiss + explicit cancel | System back closes top transient surface first; predictive back if available |
| Edge gestures | Never depend on hover/single pointer | Avoid platform nav gesture conflicts | Protect system gesture insets / back edge |
| Press feedback | Focus-visible + pointer/touch feedback | Platform press/haptic | Native/equivalent press feedback |
| Material | Capability check + opaque fallback (e.g. `var(--scrim)` then `backdrop-filter: blur(4px)`) | Native legible material | Blur optional; ship opaque fallback |
| Typography | [TYPOGRAPHY.md](./TYPOGRAPHY.md) | System UI font unless approved brand role | System UI font unless approved brand role |

## Fallbacks & verification
- A dialog over a drawer owns the single scrim (`var(--scrim)` then `backdrop-filter: blur(4px)`); clear the covered drawer's background and blur while keeping its panel and focus restoration intact.
- Reduced motion → immediate state change or short non-spatial feedback; absent blur → opaque token surface; absent haptics → keep visual/accessible signal; absent predictive back → keep back ordering; gesture unavailable → equivalent button/menu action.
- Verify minimal matrix for changed surface: web (keyboard, pointer, touch viewport), accessibility (SR, scaling, reduced motion, cancel, focus restore), native (reference + lowest supported runtime; physical device for haptics/back/edge/rendering). Record exact devices/versions/fallbacks.
