import { useState } from "react";
import type { Ref } from "react";

import { ApiError, fieldErrors, getErrorMessage } from "@/shared/api/errors";
import { zodFieldErrors } from "@/shared/lib/form";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { SelectField } from "@/shared/ui/SelectField";
import { useToast } from "@/shared/ui/toast-context";

import type { DocumentItem } from "../api";
import { toFormValues, toUpdateBody, useConfirmDocumentMutation, useUpdateExtractionMutation } from "../api";
import { DOCUMENT_TYPE_OPTIONS, FIELD_SECTIONS } from "../fields";
import type { FieldMeta } from "../fields";
import { maskGstin, sourceLabel } from "../format";
import { extractionFormSchema } from "../schemas";
import type { ExtractionField, ExtractionFormInput } from "../schemas";
import { FieldStatusChip } from "./FieldStatusChip";

interface ExtractionFormProps {
  doc: DocumentItem;
  formRef: Ref<HTMLFormElement>;
  onFieldFocus: (field: ExtractionField) => void;
}

/**
 * The extracted fields, each with its check result. Saving sends only what changed; confirming
 * saves first if needed. Remount it (key) when a new extraction version arrives.
 */
export function ExtractionForm({ doc, formRef, onFieldFocus }: ExtractionFormProps) {
  const extraction = doc.extraction;
  const initial = toFormValues(extraction);
  const [values, setValues] = useState<ExtractionFormInput>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const update = useUpdateExtractionMutation();
  const confirm = useConfirmDocumentMutation();
  const toast = useToast();
  const isConfirmed = doc.status === "confirmed";
  const isDirty = (Object.keys(values) as ExtractionField[]).some((field) => values[field] !== initial[field]);
  const isBusy = update.isPending || confirm.isPending;

  /** Validate + save changes. Returns false when something stopped the save. */
  const save = async (): Promise<boolean> => {
    setFormError(null);
    const parsed = extractionFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return false;
    }
    setErrors({});
    const body = toUpdateBody(initial, parsed.data);
    if (!body) return true;
    try {
      await update.mutateAsync({ id: doc.id, body });
      return true;
    } catch (error) {
      setErrors(fieldErrors(error));
      setFormError(getErrorMessage(error));
      return false;
    }
  };

  const handleConfirm = async () => {
    if (!(await save())) return;
    try {
      await confirm.mutateAsync(doc.id);
      toast("Document confirmed");
    } catch (error) {
      const missing = error instanceof ApiError && Array.isArray(error.details.missing) ? error.details.missing : [];
      setErrors(Object.fromEntries(missing.filter((f): f is string => typeof f === "string").map((f) => [f, "Required to confirm."])));
      setFormError(getErrorMessage(error));
    }
  };

  const set = (field: ExtractionField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const renderField = (meta: FieldMeta) => {
    const status = extraction?.field_status[meta.name];
    const reasons = status?.reasons.join(" · ");
    const source = sourceLabel(status?.source);
    const value = isConfirmed && meta.kind === "gstin" ? maskGstin(values[meta.name]) : values[meta.name];
    return (
      <Field
        key={meta.name}
        name={meta.name}
        label={meta.label}
        labelAction={<FieldStatusChip status={status} />}
        value={value}
        placeholder={meta.placeholder}
        readOnly={isConfirmed}
        type={meta.kind === "date" ? "date" : "text"}
        inputMode={meta.kind === "money" ? "decimal" : undefined}
        className={meta.kind === "money" ? "text-right tabular-nums" : undefined}
        error={errors[meta.name]}
        helper={[reasons, source].filter(Boolean).join(" · ") || undefined}
        onFocus={() => { onFieldFocus(meta.name); }}
        onChange={(event) => { set(meta.name, event.target.value); }}
      />
    );
  };

  return (
    <form
      ref={formRef}
      noValidate
      aria-label="Extracted fields"
      className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void save().then((ok) => {
          if (ok) toast("Changes saved");
        });
      }}
    >
      {formError && <Alert>{formError}</Alert>}
      <SelectField
        label="Document type"
        name="document_type"
        options={DOCUMENT_TYPE_OPTIONS}
        value={values.document_type}
        disabled={isConfirmed}
        onChange={(event) => { set("document_type", event.target.value); }}
      />
      {FIELD_SECTIONS.map((section) => (
        <fieldset key={section.title} className="flex flex-col gap-3.5">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-secondary">{section.title}</legend>
          {section.fields.map(renderField)}
        </fieldset>
      ))}
      {!isConfirmed && (
        <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3">
          {isDirty && <span className="mr-auto text-xs text-secondary">Unsaved changes</span>}
          <Button type="submit" variant="secondary" disabled={!isDirty || isBusy} loading={update.isPending && !confirm.isPending}>
            Save changes
          </Button>
          <Button disabled={isBusy} loading={confirm.isPending} onClick={() => void handleConfirm()}>
            {isDirty ? "Save and confirm" : "Confirm document"}
          </Button>
        </div>
      )}
    </form>
  );
}
