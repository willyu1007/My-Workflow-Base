/** Settings chrome; `onSave` must reject on failure so dirty state persists. */
"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type {
  SettingsField,
  SettingsFieldValue,
  SettingsSchema,
  SettingsSection,
  SettingsValues,
} from "../contracts/settings.js";
import { ActionButton } from "./action-button.js";
import { FieldControl } from "./field-control.js";

export function SettingsFrame({
  schema,
  values,
  onSave,
  slots,
  onDiscard,
  onError,
  navHeading = "设置分区",
  dirtyLabel = "有未保存更改",
  saveLabel = "保存",
  discardLabel = "放弃",
}: {
  readonly schema: SettingsSchema;
  readonly values: SettingsValues;
  readonly onSave: (values: SettingsValues) => void | Promise<void>;
  readonly slots?: Readonly<Record<string, ReactNode>>;
  readonly onDiscard?: () => void;
  readonly onError?: (error: unknown) => void;
  readonly navHeading?: string;
  readonly dirtyLabel?: string;
  readonly saveLabel?: string;
  readonly discardLabel?: string;
}): React.ReactElement {
  const [activeKey, setActiveKey] = useState<string>(schema.sections[0]?.key ?? "");
  const [baseline, setBaseline] = useState<SettingsValues>(values);
  const [draft, setDraft] = useState<SettingsValues>(values);
  const [saving, setSaving] = useState(false);

  const dirty = useMemo(() => !valuesEqual(draft, baseline), [draft, baseline]);
  const active = useMemo(
    () => schema.sections.find((s) => s.key === activeKey) ?? schema.sections[0],
    [schema.sections, activeKey],
  );

  const setField = useCallback((key: string, value: SettingsFieldValue) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }, []);

  const discard = useCallback(() => {
    setDraft(baseline);
    onDiscard?.();
  }, [baseline, onDiscard]);

  const save = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(draft);
      setBaseline(draft);
    } catch (error) {
      onError?.(error);
    } finally {
      setSaving(false);
    }
  }, [draft, onSave, saving, onError]);

  return (
    <div className="wb-settings">
      <div className="wb-settings__body">
        <nav className="wb-settings__nav" aria-label={navHeading}>
          <div className="wb-settings__navhead">{navHeading}</div>
          {schema.sections.map((s) => {
            const on = s.key === active?.key;
            return (
              <button
                key={s.key}
                type="button"
                className={`wb-settings__navitem${on ? " wb-settings__navitem--active" : ""}`}
                onClick={() => setActiveKey(s.key)}
                {...(on ? { "aria-current": "true" as const } : {})}
              >
                {s.label}
              </button>
            );
          })}
        </nav>
        <div className="wb-settings__content">
          {active && (
            <SectionBody section={active} draft={draft} setField={setField} slots={slots} />
          )}
        </div>
      </div>
      {dirty && (
        <div className="wb-settings__savebar" role="status" aria-live="polite">
          <span className="wb-settings__dirty">
            <span className="wb-settings__dot" aria-hidden="true" />
            {dirtyLabel}
          </span>
          <span className="wb-settings__saveactions">
            <ActionButton onClick={discard} disabled={saving}>
              {discardLabel}
            </ActionButton>
            <ActionButton kind="primary" onClick={save} disabled={saving}>
              {saving ? "保存中…" : saveLabel}
            </ActionButton>
          </span>
        </div>
      )}
    </div>
  );
}

function SectionBody({
  section,
  draft,
  setField,
  slots,
}: {
  readonly section: SettingsSection;
  readonly draft: SettingsValues;
  readonly setField: (key: string, value: SettingsFieldValue) => void;
  readonly slots?: Readonly<Record<string, ReactNode>> | undefined;
}): React.ReactElement {
  return (
    <>
      {section.blocks.map((block, i) => {
        if (block.kind === "slot") {
          return (
            <section className="wb-settings__slotgroup" key={`slot-${block.key}`}>
              <div className="wb-settings__grouplabel">
                {block.label}
                {block.hint && <span className="wb-settings__grouphint"> · {block.hint}</span>}
              </div>
              <div className="wb-settings__slot">
                {slots?.[block.key] ?? (
                  <div className="wb-settings__slotmissing">缺少渲染槽:{block.key}</div>
                )}
              </div>
            </section>
          );
        }
        return (
          <section className="wb-settings__group" key={`group-${i}`}>
            {block.label && <div className="wb-settings__grouplabel">{block.label}</div>}
            {block.fields.map((f) => (
              <FieldRow key={f.key} field={f} value={draft[f.key]} setField={setField} />
            ))}
          </section>
        );
      })}
    </>
  );
}

function FieldRow({
  field,
  value,
  setField,
}: {
  readonly field: SettingsField;
  readonly value: SettingsFieldValue | undefined;
  readonly setField: (key: string, value: SettingsFieldValue) => void;
}): React.ReactElement {
  const stack = field.kind === "textarea";
  const id = `set-${field.key}`;
  const labelId = `setlbl-${field.key}`;
  return (
    <div className={`wb-settings__row${stack ? " wb-settings__row--stack" : ""}`}>
      <div className="wb-settings__rowhead">
        <label className="wb-settings__label" id={labelId} htmlFor={id}>
          {field.label}
        </label>
        {field.desc && <div className="wb-settings__desc">{field.desc}</div>}
      </div>
      <div className="wb-settings__control">
        <FieldControl
          variant="settings"
          id={id}
          field={field}
          value={value}
          setField={setField}
          labelId={labelId}
        />
      </div>
    </div>
  );
}

function valuesEqual(a: SettingsValues, b: SettingsValues): boolean {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  if (ak.length !== bk.length) return false;
  return ak.every((k) => Object.is(a[k], b[k]));
}
