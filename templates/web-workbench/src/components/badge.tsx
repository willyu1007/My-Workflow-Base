/**
 * StatusBadge — generic semantic badge. Takes a pre-resolved `tone` + `label`
 * (the scenario maps its own status vocabulary → tone/label upstream), so this
 * component carries no domain vocabulary. Tone colors come from the shared
 * `mt-badge--*` palette.
 */
import type { CardTone } from "../contracts/card-model.js";

export function StatusBadge({
  tone,
  label,
  dot,
  plain,
}: {
  readonly tone: CardTone;
  readonly label: string;
  readonly dot?: boolean;
  /** Pill-free status indicator: crisp 4.5px semantic dot + toned text with zero background chrome. */
  readonly plain?: boolean;
}): React.ReactElement {
  return (
    <span
      className={`mt-badge mt-badge--${tone}${dot ? " mt-badge--dot" : ""}${plain ? " mt-badge--plain" : ""}`}
    >
      {label}
    </span>
  );
}
