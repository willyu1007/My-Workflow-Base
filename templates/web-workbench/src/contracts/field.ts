/** Shared declarative field contracts for Settings and Form (no React/functions). */

export type FieldValue = string | number | boolean;

interface FieldBase {
  readonly key: string;
  readonly label: string;
  readonly desc?: string;
  /** Enforced by `<FormFrame>`; ignored by `<SettingsFrame>`. */
  readonly required?: boolean;
}

export interface ToggleField extends FieldBase {
  readonly kind: "toggle";
}

export interface SelectField extends FieldBase {
  readonly kind: "select";
  readonly options: readonly { readonly value: string; readonly label: string }[];
}

export interface TextField extends FieldBase {
  readonly kind: "text";
  readonly placeholder?: string;
  readonly maxLength?: number;
  /** Serialised RegExp source string. */
  readonly pattern?: string;
  readonly patternMessage?: string;
}

/** Yields `number` or `""` when cleared. */
export interface NumberField extends FieldBase {
  readonly kind: "number";
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly placeholder?: string;
}

export interface TextareaField extends FieldBase {
  readonly kind: "textarea";
  readonly placeholder?: string;
  readonly rows?: number;
  readonly maxLength?: number;
}

export type Field = ToggleField | SelectField | TextField | NumberField | TextareaField;

export type FieldValues = Record<string, FieldValue>;
