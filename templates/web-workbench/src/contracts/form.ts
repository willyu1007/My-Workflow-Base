/** Declarative form schema (no React/functions); cross-field rules use `<FormFrame validate>`. */

import type { Field } from "./field.js";

export interface FormGroup {
  readonly key: string;
  readonly label?: string;
  readonly hint?: string;
  /** Grid columns (defaults to 1; collapses <560px). */
  readonly columns?: 1 | 2 | 3;
  readonly fields: readonly Field[];
}

export interface FormSchema {
  readonly groups: readonly FormGroup[];
}

/** Field key -> error message; host `validate` overrides built-in constraints. */
export type FormErrors = Readonly<Record<string, string>>;
