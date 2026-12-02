import { useState } from "react";

import { fieldErrors, getErrorMessage } from "@/shared/api/errors";
import { isIsoDate, todayIsoDate } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { Field } from "@/shared/ui/Field";
import { useToast } from "@/shared/ui/toast-context";

import type { Invoice } from "../api";
import { useMarkInvoicePaidMutation } from "../api";

interface MarkPaidDialogProps {
  invoice: Invoice;
  onClose: () => void;
}

/** Record the payment: the full total goes into the ledger as income on the chosen date. */
export function MarkPaidDialog({ invoice, onClose }: MarkPaidDialogProps) {
  const today = todayIsoDate();
  const [paidOn, setPaidOn] = useState(today);
  const [error, setError] = useState<string | undefined>();
  const markPaid = useMarkInvoicePaidMutation();
  const toast = useToast();

  const handleSubmit = () => {
    if (!isIsoDate(paidOn)) {
      setError("Enter a valid date.");
      return;
    }
    if (paidOn > today) {
      setError("The payment date can't be in the future.");
      return;
    }
    if (paidOn < invoice.issue_date) {
      setError("The payment date can't be before the issue date.");
      return;
    }
    setError(undefined);
    markPaid.mutate({ id: invoice.id, paidOn }, {
      onSuccess: () => {
        toast("Invoice marked paid", "The payment was added to your ledger.");
        onClose();
      },
      onError: (err) => { setError(fieldErrors(err).paid_on); },
    });
  };

  return (
    <Dialog open title="Mark as paid" onClose={onClose}>
      <form noValidate className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); handleSubmit(); }}>
        <p className="text-[13px] text-secondary">
          <strong className="text-text">{formatMoney(invoice.total, invoice.currency)}</strong> from {invoice.client.name} will
          be recorded as income in your ledger.
        </p>
        <Field label="Payment received on" type="date" value={paidOn} max={today} min={invoice.issue_date} error={error}
          onChange={(event) => { setPaidOn(event.target.value); }} />
        {markPaid.isError && !error && <Alert>{getErrorMessage(markPaid.error)}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={markPaid.isPending}>
            Mark paid
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
