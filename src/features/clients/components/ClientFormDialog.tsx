import { useState } from "react";

import { fieldErrors, getErrorMessage } from "@/shared/api/errors";
import { zodFieldErrors } from "@/shared/lib/form";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { Field } from "@/shared/ui/Field";
import { useToast } from "@/shared/ui/toast-context";

import type { Client } from "../api";
import { toClientBody, useCreateClientMutation, useUpdateClientMutation } from "../api";
import { clientFormSchema } from "../schemas";
import type { ClientFormInput } from "../schemas";

interface ClientFormDialogProps {
  open: boolean;
  /** Edit this client; omit to create a new one. */
  client?: Client;
  onClose: () => void;
  onSaved?: (client: Client) => void;
}

const toInput = (client?: Client): ClientFormInput => ({
  name: client?.name ?? "",
  email: client?.email ?? "",
  billing_address: client?.billing_address ?? "",
});

/** Create or edit a client. Remount (key) to reset it for another client. */
export function ClientFormDialog({ open, client, onClose, onSaved }: ClientFormDialogProps) {
  const [values, setValues] = useState<ClientFormInput>(() => toInput(client));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useCreateClientMutation();
  const update = useUpdateClientMutation();
  const mutation = client ? update : create;
  const toast = useToast();

  const set = (field: keyof ClientFormInput, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== field)));
  };

  const handleSubmit = async () => {
    const parsed = clientFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    const body = toClientBody(parsed.data);
    try {
      const saved = client ? await update.mutateAsync({ id: client.id, body }) : await create.mutateAsync(body);
      toast(client ? "Client updated" : "Client added");
      onSaved?.(saved);
      onClose();
    } catch (error) {
      setErrors(fieldErrors(error));
    }
  };

  return (
    <Dialog open={open} title={client ? "Edit client" : "New client"} onClose={onClose}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        {mutation.isError && Object.keys(fieldErrors(mutation.error)).length === 0 && (
          <Alert>{getErrorMessage(mutation.error)}</Alert>
        )}
        <Field label="Name" name="name" value={values.name} error={errors.name} autoComplete="organization"
          onChange={(event) => { set("name", event.target.value); }} />
        <Field label="Email (optional)" name="email" type="email" value={values.email} error={errors.email}
          onChange={(event) => { set("email", event.target.value); }} />
        <Field label="Billing address (optional)" name="billing_address" value={values.billing_address}
          error={errors.billing_address} autoComplete="street-address"
          onChange={(event) => { set("billing_address", event.target.value); }} />
        {client && (
          <p className="text-xs text-secondary">Invoices already sent keep the details they were sent with.</p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {client ? "Save" : "Add client"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
