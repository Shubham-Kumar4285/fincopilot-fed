import { getErrorMessage } from "@/shared/api/errors";
import { formatMoney } from "@/shared/lib/money";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { useToast } from "@/shared/ui/toast-context";

import type { Invoice } from "../api";
import { useVoidInvoiceMutation } from "../api";

export function VoidInvoiceDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const voidInvoice = useVoidInvoiceMutation();
  const toast = useToast();
  const isPaid = invoice.status === "paid";

  return (
    <Dialog open title={`Void ${invoice.invoice_number}`} onClose={onClose}>
      <p className="text-[13px] text-secondary">
        A void invoice stays on record but can&apos;t be sent or paid, and its number isn&apos;t reused. To bill again,
        create a new invoice.
      </p>
      {isPaid && (
        <Alert tone="warning">
          This invoice is paid. Voiding it adds a reversing entry of{" "}
          {formatMoney(`-${invoice.total}`, invoice.currency)} to your ledger.
        </Alert>
      )}
      {voidInvoice.isError && <Alert>{getErrorMessage(voidInvoice.error)}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Keep invoice
        </Button>
        <Button
          variant="destructive"
          loading={voidInvoice.isPending}
          onClick={() => {
            voidInvoice.mutate(invoice.id, {
              onSuccess: () => {
                toast("Invoice voided");
                onClose();
              },
            });
          }}
        >
          Void invoice
        </Button>
      </div>
    </Dialog>
  );
}
