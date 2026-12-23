# Typography contract

One scale, consumed — never redeclared.

## Scale (`tokens.css`)

| Role | Size / lh / weight | Class | Use |
|---|---|---|---|
| Display | 56 / 1.05 / 800 | `.mt-display` | hero wordmark |
| H1 | 40 / 1.1 / 700 | `.mt-h1` | page title |
| H2 | 28 / 1.2 / 700 | `.mt-h2` | section title |
| H3 | 20 / 1.3 / 600 | `.mt-h3` | subsection |
| H4 | 16 / 1.35 / 600 | `.mt-h4` | card / block title |
| Body | 15 / 1.55 / 400 | `.mt-body` | running text |
| Small | 13 / 1.5 | `.mt-small` | secondary / meta |
| Caption | 12 / 1.4 / 600 · uppercase | `.mt-caption` | Latin eyebrows |
| Code | 13 (mono) | `.mt-code` | inline code / timestamps |

Kit defines `--font-*` stacks only (no Google Fonts `@import`). Redefining `--font-*` is the sole sanctioned host token override.

## Host font wiring (`next/font/local`)

```tsx
// app/layout.tsx
import "@willyu1007/web-workbench/styles";
import "./fonts.css";
import localFont from "next/font/local";

const sans = localFont({ src: "./fonts/inter/InterVariable.woff2", weight: "100 900", variable: "--f-sans", display: "swap" });
```

```css
/* fonts.css */
:root {
  --font-sans: var(--f-sans, "PingFang SC"), "SF Pro Text", -apple-system, BlinkMacSystemFont,
    "PingFang SC", "HarmonyOS Sans", "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei",
    "Source Han Sans SC", system-ui, sans-serif;
  --font-display: var(--f-sans, "PingFang SC"), "SF Pro Display", -apple-system, BlinkMacSystemFont,
    "PingFang SC", "HarmonyOS Sans", "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei",
    system-ui, sans-serif;
  --font-mono: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
}
```

Use variable weight range `"100 900"` to avoid synthetic weights. `--font-serif` and `--font-hand` are unused by the kit; load only if rendered.

## Verification specimens
Verify rendered fonts in DevTools (`Rendered Fonts`) and check no synthetic weights:
- Chinese: `新的聊天。请确认后再继续。`
- Mixed: `workbench 工作流 v2 — actor 记录`
- Numeric: `2026-07-31 12:48 · 38% · ¥1,024.50`
- States: label, body, caption, error, disabled, long heading, scaling, regular/medium/semibold/bold.

## Rules & enforcement
- App-authored text uses `.mt-*` classes or scale tokens (`var(--h3-size)` etc.); never literal `font-size`/`font-weight`/`font-family`.
- Structured components carry their own tuned type; do not restyle.
- Host lint presets: `@willyu1007/web-workbench/stylelint` and `@willyu1007/web-workbench/eslint` (see [GOVERNANCE.md](./GOVERNANCE.md)).

## Snap cheatsheet
`11–12px` → `.mt-caption` | `13–14px` → `.mt-small` | `15px` → `.mt-body` | `16–18px` → `.mt-h4` | `19–22px` → `.mt-h3` | `24–28px` → `.mt-h2` | weight `800` → `.mt-display` only.
