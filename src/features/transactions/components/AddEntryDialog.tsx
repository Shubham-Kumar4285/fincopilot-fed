import { useState } from "react";

import { fieldErrors, getErrorMessage } from "@/shared/api/errors";
import { todayIsoDate } from "@/shared/lib/date";
import { zodFieldErrors } from "@/shared/lib/form";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { Field } from "@/shared/ui/Field";
import { SelectField } from "@/shared/ui/SelectField";
import { useToast } from "@/shared/ui/toast-context";

import { toEntryBody, useCreateEntryMutation } from "../api";
import { entryFormSchema } from "../schemas";
import type { EntryFormInput } from "../schemas";

const TYPE_OPTIONS = [
  { value: "expense", label: "Expense (money out)" },
  { value: "income", label: "Income (money in)" },
] as const;

/**
 * A manual ledger entry, for money with no invoice or receipt. One Idempotency-Key per dialog, so
 * pressing "Add" again after a network error can never post the entry twice.
 */
export function AddEntryDialog({ onClose }: { onClose: () => void }) {
  const [values, setValues] = useState<EntryFormInput>({ type: "expense", amount: "", occurred_on: todayIsoDate(), description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const create = useCreateEntryMutation();
  const toast = useToast();

  const set = (field: keyof EntryFormInput, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== field)));
  };

  const handleSubmit = () => {
    const parsed = entryFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    create.mutate({ body: toEntryBody(parsed.data), idempotencyKey }, {
      onSuccess: () => {
        toast("Entry added to your ledger");
        onClose();
      },
      onError: (error) => { setErrors(fieldErrors(error)); },
    });
  };

  return (
    <Dialog open title="Add a ledger entry" onClose={onClose}>
      <form noValidate className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); handleSubmit(); }}>
        {create.isError && Object.keys(fieldErrors(create.error)).length === 0 && <Alert>{getErrorMessage(create.error)}</Alert>}
        <SelectField label="Type" options={TYPE_OPTIONS} value={values.type} onChange={(event) => { set("type", event.target.value); }} />
        <Field label="Amount" inputMode="decimal" value={values.amount} error={errors.amount} placeholder="1250.50"
          className="text-right tabular-nums" onChange={(event) => { set("amount", event.target.value); }} />
        <Field label="Date" type="date" value={values.occurred_on} max={todayIsoDate()} error={errors.occurred_on}
          onChange={(event) => { set("occurred_on", event.target.value); }} />
        <Field label="Description (optional)" value={values.description} error={errors.description} maxLength={500}
          placeholder="Co-working day pass" onChange={(event) => { set("description", event.target.value); }} />
        <p className="text-xs text-secondary">Ledger entries can&apos;t be edited later. Mistakes are fixed with a reversing entry.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Add entry
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
