/** Pure-data settings schema; slots self-manage persistence outside the save bar. */

import type {
  Field,
  FieldValue,
  FieldValues,
  NumberField,
  SelectField,
  TextField,
  TextareaField,
  ToggleField,
} from "./field.js";

export type SettingsFieldValue = FieldValue;
export type SettingsToggleField = ToggleField;
export type SettingsSelectField = SelectField;
export type SettingsTextField = TextField;
export type SettingsNumberField = NumberField;
export type SettingsTextareaField = TextareaField;
export type SettingsField = Field;

export interface SettingsGroupBlock {
  readonly kind: "group";
  readonly label?: string;
  readonly fields: readonly SettingsField[];
}

/** Bespoke panel resolved from `slots`; unmounts when section is inactive. */
export interface SettingsSlotBlock {
  readonly kind: "slot";
  readonly key: string;
  readonly label: string;
  readonly hint?: string;
}

export type SettingsBlock = SettingsGroupBlock | SettingsSlotBlock;

export interface SettingsSection {
  readonly key: string;
  readonly label: string;
  readonly blocks: readonly SettingsBlock[];
}

export interface SettingsSchema {
  readonly sections: readonly SettingsSection[];
}

/** Draft/saved values by key; cleared number fields yield `""`. */
export type SettingsValues = FieldValues;
