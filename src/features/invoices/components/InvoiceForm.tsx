import { Plus } from "lucide-react";
import { useState } from "react";

import { ClientFormDialog, useClientOptionsQuery } from "@/features/clients";
import { fieldErrors, getErrorMessage } from "@/shared/api/errors";
import { todayIsoDate } from "@/shared/lib/date";
import { zodFieldErrors } from "@/shared/lib/form";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { SelectField } from "@/shared/ui/SelectField";

import type { Invoice } from "../api";
import { toFormValues, toInvoiceBody, useCreateInvoiceMutation, useUpdateInvoiceMutation } from "../api";
import { emptyLine, invoiceFormSchema } from "../schemas";
import type { InvoiceFormInput } from "../schemas";
import { LineItemsEditor } from "./LineItemsEditor";

interface InvoiceFormProps {
  /** Edit this draft; omit to create a new invoice. */
  invoice?: Invoice;
  /** The workspace's base currency, the default for new invoices. */
  defaultCurrency: string;
  onSaved: (invoice: Invoice) => void;
  onCancel: () => void;
}

const newInvoice = (currency: string): InvoiceFormInput => ({
  client_id: "",
  issue_date: todayIsoDate(),
  due_date: "",
  currency,
  tax_rate: "0",
  line_items: [emptyLine()],
});

/** Create a draft or edit one. The server numbers the invoice and calculates every amount. */
export function InvoiceForm({ invoice, defaultCurrency, onSaved, onCancel }: InvoiceFormProps) {
  const [values, setValues] = useState<InvoiceFormInput>(() => (invoice ? toFormValues(invoice) : newInvoice(defaultCurrency)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isAddingClient, setIsAddingClient] = useState(false);
  const clients = useClientOptionsQuery();
  const create = useCreateInvoiceMutation();
  const update = useUpdateInvoiceMutation();
  const isPending = create.isPending || update.isPending;

  const set = <K extends keyof InvoiceFormInput>(field: K, value: InvoiceFormInput[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    // A fixed field shouldn't keep showing its old error (line edits clear every line error).
    setErrors((current) => Object.fromEntries(
      Object.entries(current).filter(([key]) => key !== field && !(field === "line_items" && key.startsWith("line_items"))),
    ));
  };

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = invoiceFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    const body = toInvoiceBody(parsed.data);
    try {
      onSaved(invoice ? await update.mutateAsync({ id: invoice.id, body }) : await create.mutateAsync(body));
    } catch (error) {
      setErrors(fieldErrors(error));
      setFormError(getErrorMessage(error));
    }
  };

  const clientOptions = [
    { value: "", label: clients.isPending ? "Loading clients…" : "Choose a client" },
    ...(clients.data ?? []).map((client) => ({ value: client.id, label: client.name })),
  ];

  return (
    <>
      <form
        noValidate
        aria-label={invoice ? `Edit ${invoice.invoice_number}` : "New invoice"}
        className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        {formError && <Alert>{formError}</Alert>}
        {clients.isError && <Alert>Clients couldn&apos;t be loaded. {getErrorMessage(clients.error)}</Alert>}

        <div className="flex items-end gap-2">
          <SelectField label="Client" name="client_id" options={clientOptions} value={values.client_id} error={errors.client_id}
            disabled={clients.isPending} onChange={(event) => { set("client_id", event.target.value); }} />
          <Button variant="secondary" className="shrink-0" onClick={() => { setIsAddingClient(true); }}>
            <Plus size={14} aria-hidden /> New client
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Issue date" type="date" value={values.issue_date} error={errors.issue_date}
            onChange={(event) => { set("issue_date", event.target.value); }} />
          <Field label="Due date (optional)" type="date" value={values.due_date} error={errors.due_date}
            onChange={(event) => { set("due_date", event.target.value); }} />
          <Field label="Currency" value={values.currency} error={errors.currency} maxLength={3} autoCapitalize="characters"
            onChange={(event) => { set("currency", event.target.value); }} />
          <Field label="Tax rate (%)" value={values.tax_rate} error={errors.tax_rate} inputMode="decimal"
            helper="Applied to the subtotal, e.g. 18 for GST at 18%."
            onChange={(event) => { set("tax_rate", event.target.value); }} />
        </div>

        <LineItemsEditor lines={values.line_items} errors={errors} onChange={(lines) => { set("line_items", lines); }} />

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
          <span className="mr-auto text-xs text-secondary">Amounts, tax and the total are calculated when you save.</span>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" loading={isPending}>
            {invoice ? "Save draft" : "Create draft"}
          </Button>
        </div>
      </form>
      {/* Outside the form: the dialog has a form of its own, and forms can't be nested. */}
      {isAddingClient && (
        <ClientFormDialog
          open
          onClose={() => { setIsAddingClient(false); }}
          onSaved={(client) => { set("client_id", client.id); }}
        />
      )}
    </>
  );
}
