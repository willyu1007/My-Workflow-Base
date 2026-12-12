"use client";

import type { Field, FieldValue } from "../contracts/field.js";
import { Toggle } from "./toggle.js";

type FieldControlProps = {
  readonly field: Field;
  readonly value: FieldValue | undefined;
  readonly id: string;
  readonly setField: (key: string, value: FieldValue) => void;
} & (
  | { readonly variant: "settings"; readonly labelId: string }
  | {
      readonly variant: "form";
      readonly error: boolean;
      readonly describedBy: string | undefined;
      readonly register: (el: HTMLElement | null) => void;
    }
);

export function FieldControl(props: FieldControlProps): React.ReactElement {
  const { field, value, id, setField } = props;
  const settings = props.variant === "settings";
  const error = !settings && props.error;
  const describedBy = settings ? undefined : props.describedBy;
  const registration = settings ? {} : { ref: props.register };
  const invalid = error ? { "aria-invalid": true as const } : {};
  const described = describedBy ? { "aria-describedby": describedBy } : {};
  const inputClass = settings ? "mt-input wb-settings__input" : `mt-input${error ? " mt-input--error" : ""}`;

  switch (field.kind) {
    case "toggle": {
      const on = value === true;
      return (
        <Toggle
          id={id}
          {...registration}
          checked={on}
          {...(settings ? { ariaLabelledBy: props.labelId } : {})}
          {...(describedBy ? { ariaDescribedBy: describedBy } : {})}
          onChange={(next) => setField(field.key, next)}
        />
      );
    }
    case "select":
      return (
        <select
          id={id}
          {...registration}
          className={settings ? "mt-select wb-settings__select" : `mt-select${error ? " mt-input--error" : ""}`}
          value={String(value ?? "")}
          onChange={(e) => setField(field.key, e.target.value)}
          {...invalid}
          {...described}
        >
          {/* A required select must be able to START unanswered, or "required"
              means nothing — the first option would already satisfy it. */}
          {!settings && field.required && <option value="">—</option>}
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "number":
      return (
        <input
          id={id}
          {...registration}
          type="number"
          className={inputClass}
          value={value === undefined || value === "" ? "" : Number(value)}
          onChange={(e) =>
            setField(
              field.key,
              e.target.value === "" || Number.isNaN(e.target.valueAsNumber)
                ? ""
                : e.target.valueAsNumber,
            )
          }
          {...(field.min !== undefined ? { min: field.min } : {})}
          {...(field.max !== undefined ? { max: field.max } : {})}
          {...(field.step !== undefined ? { step: field.step } : {})}
          {...(field.placeholder !== undefined ? { placeholder: field.placeholder } : {})}
          {...invalid}
          {...described}
        />
      );
    case "textarea":
      return (
        <textarea
          id={id}
          {...registration}
          className={`mt-textarea${error ? " mt-input--error" : ""}`}
          value={String(value ?? "")}
          onChange={(e) => setField(field.key, e.target.value)}
          rows={field.rows ?? 3}
          {...(field.placeholder !== undefined ? { placeholder: field.placeholder } : {})}
          {...invalid}
          {...described}
        />
      );
    case "text":
    default:
      return (
        <input
          id={id}
          {...registration}
          type="text"
          className={inputClass}
          value={String(value ?? "")}
          onChange={(e) => setField(field.key, e.target.value)}
          {...(field.placeholder !== undefined ? { placeholder: field.placeholder } : {})}
          {...invalid}
          {...described}
        />
      );
  }
}
