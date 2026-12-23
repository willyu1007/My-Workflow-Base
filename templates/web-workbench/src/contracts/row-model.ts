/** List/Queue row contract; `href` (link) and `trailing` (actions) are mutually exclusive. */
import type { ReactNode } from "react";
import type { CardTone } from "./card-model.js";

export interface RowMeta {
  readonly text: string;
  readonly tone?: CardTone;
}

export interface RowMetric {
  readonly label: string;
  readonly value: ReactNode;
}

export interface RowModel {
  /** List: whole-row link → detail (auto chevron + hover). */
  readonly href?: string;
  /** With `href`, replaces the chevron with a labelled call-to-action ("去批改 →"). */
  readonly cta?: string;
  /** Avatar / status dot / icon at the row start. */
  readonly leading?: ReactNode;
  readonly title: ReactNode;
  /** Inline secondary identifier after the title (e.g. #ref). */
  readonly sub?: ReactNode;
  readonly meta?: readonly RowMeta[];
  /** A secondary preview line under the title (e.g. a feedback summary), clamped. */
  readonly note?: ReactNode;
  /** Trailing inline metrics (score / counts). */
  readonly metrics?: readonly RowMetric[];
  /** Trailing status badge (tone source shared with cards/tables). */
  readonly status?: { readonly tone: CardTone; readonly label: string };
  /** Escape hatch: Queue action buttons / custom trailing content. */
  readonly trailing?: ReactNode;
  /** Controlled variant: a palette-tone attention accent (left edge). Optional. */
  readonly emphasis?: CardTone;
}
