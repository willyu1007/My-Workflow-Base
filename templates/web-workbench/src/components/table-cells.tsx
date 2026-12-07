/**
 * Cell kit — reusable cell renderers for EntityTable columns. They cover the
 * common 80% (identity, status, metric, progress) so scenarios compose columns
 * instead of re-hand-rolling cells, keeping cell look consistent. The column
 * `render` escape hatch stays open for the bespoke 20%.
 */
import type { ReactNode } from "react";
import type { CardTone } from "../contracts/card-model.js";
import { StatusBadge } from "./badge.js";

/** Identity cell: avatar + primary name + secondary ref. */
export function CellIdentity({
  avatar,
  avatarTone = "neutral",
  avatarSize,
  name,
  sub,
}: {
  readonly avatar?: ReactNode;
  readonly avatarTone?: "neutral" | "brand" | "staff" | "warm";
  readonly avatarSize?: "sm" | "md" | "lg";
  readonly name: ReactNode;
  readonly sub?: ReactNode;
}): React.ReactElement {
  const sizeClass = avatarSize ? `mt-avatar--${avatarSize}` : "wb-avatar-row";
  const toneClass = avatarTone === "brand" ? "" : ` mt-avatar--${avatarTone}`;
  return (
    <div className="wb-tcell-id">
      {avatar != null && (
        <span
          className={`mt-avatar ${sizeClass}${toneClass}`}
          aria-hidden="true"
        >
          {avatar}
        </span>
      )}
      <div className="wb-tcell-id__main">
        <span className="wb-tcell-id__name">{name}</span>
        {sub != null && <span className="wb-mono wb-hint">{sub}</span>}
      </div>
    </div>
  );
}

/** Numeric / metric cell: mono tabular, optional semantic tone, muted fallback. */
export function CellMetric({
  value,
  tone,
  empty = "—",
}: {
  readonly value: string | number | null | undefined;
  readonly tone?: CardTone | undefined;
  readonly empty?: ReactNode;
}): React.ReactElement {
  if (value == null || value === "") return <span className="wb-muted">{empty}</span>;
  return <span className={`wb-mono${tone ? ` wb-tone--${tone}` : ""}`}>{value}</span>;
}

/** Progress cell: a mono fraction + a compact fixed-width bar. */
export function CellProgress({
  value,
  max,
  display,
  tone,
}: {
  readonly value: number;
  readonly max: number;
  readonly display?: string;
  readonly tone?: "navy" | "accent" | "success" | "warning";
}): React.ReactElement {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <span className="wb-tcell-progress">
      <span className="wb-tcell-progress__label">{display ?? `${value}/${max}`}</span>
      <span className="wb-tcell-progress__track">
        <span
          className={`wb-tcell-progress__fill${tone && tone !== "navy" ? ` wb-tcell-progress__fill--${tone}` : ""}`}
          style={{ width: `${pct}%` }}
        />
      </span>
    </span>
  );
}

/**
 * Status cell: the canonical status badge. Takes a pre-resolved tone + label —
 * the scenario maps its own status → tone/label upstream (single tone source),
 * so the cell stays domain-agnostic.
 */
export function CellStatus({
  tone,
  label,
  dot = true,
  plain = true,
}: {
  readonly tone: CardTone;
  readonly label: string;
  readonly dot?: boolean;
  readonly plain?: boolean;
}): React.ReactElement {
  return <StatusBadge tone={tone} label={label} {...(dot ? { dot } : {})} {...(plain ? { plain } : {})} />;
}
