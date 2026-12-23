# Design-value governance

Rule: **no brand literals in host code.** See [DECISIONS.md](./DECISIONS.md) and [TYPOGRAPHY.md](./TYPOGRAPHY.md).

## Locked rules

| Rule | Blocks | Allows |
|---|---|---|
| `font-size` / `font-weight` / `font-family` / `font` | any literal | `var(--…)`, CSS-wide resets |
| `color`, `background-color`, `border-*-color`, `outline-color`, `caret-color`, `text-decoration-color`, `column-rule-color`, `fill`, `stroke` | literals + named colors | `var(--…)`, resets, `transparent`, `currentColor`, `none` |
| **any declaration** (incl. shorthands, functions, custom props) | `#rgb`/`#rrggbb`, `rgb()`/`rgba()`, `hsl()`/`hsla()`, `lab()`/`lch()`/`oklab()`/`oklch()`/`color()` | everything else (`color-mix(in oklab, var(...))` allowed because patterns anchor on `(`) |
| `transition` / `transition-property` | `all` | named properties |
| JSX `style={{ … }}` | literal font/color values (both `fontSize:` and `"fontSize":` keys) | `var(--…)`, keywords, dynamic expressions |

- Explicit color properties trip both layers intentionally (avoiding a named-color blacklist).
- Composed `box-shadow` geometry with token colors is allowed; prefer `--shadow-xs`…`--shadow-xl`.

## Adopting (host code only; never lint kit `src/styles`)

```jsonc
// .stylelintrc.json
{ "extends": ["@willyu1007/web-workbench/stylelint"] }
```

```js
// eslint.config.js — flat-config `no-restricted-syntax` is last-wins; merge selectors if already used
import workbenchDesign from "@willyu1007/web-workbench/eslint";
export default [...workbenchDesign];
```

## Debt gate

```bash
stylelint "src/**/*.css" -f json -o .lint/style.json || true
node node_modules/@willyu1007/web-workbench/dist/lint/design-debt.mjs --report .lint/style.json --debt design-debt.json
```

Reads stylelint or ESLint JSON (auto-detected). Every entry requires `path` (repo-relative suffix match), `rules` (array), `owner`, `expires_at_utc`, and `reason`. Missing field, malformed date, or expired entry fails; needless entry warns only; absent debt file = zero debt.

## Literal-required contexts (`@willyu1007/web-workbench/brand`)

For `themeColor`, manifests, or emails that cannot take `var()`:

```ts
import { brand } from "@willyu1007/web-workbench/brand"; // canvas, surface, ink, navy, orange
```

Generated from `tokens/base.json` (plain hex literals only; emitter rejects `var()` aliases). Everything that accepts `var()` must use `var()`.
