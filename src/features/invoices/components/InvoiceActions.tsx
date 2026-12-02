import { useState } from "react";

import { useMyRole } from "@/features/organizations";
import { getErrorMessage } from "@/shared/api/errors";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { useToast } from "@/shared/ui/toast-context";

import type { Invoice } from "../api";
import { useSendInvoiceMutation } from "../api";
import { MarkPaidDialog } from "./MarkPaidDialog";
import { VoidInvoiceDialog } from "./VoidInvoiceDialog";

interface InvoiceActionsProps {
  invoice: Invoice;
  onEdit: () => void;
}

/** What can happen next, by status. Void is owner/admin only (the server enforces it too). */
export function InvoiceActions({ invoice, onEdit }: InvoiceActionsProps) {
  const [dialog, setDialog] = useState<"paid" | "void" | null>(null);
  const send = useSendInvoiceMutation();
  const { isAdmin } = useMyRole();
  const toast = useToast();
  const { status } = invoice;
  const close = () => { setDialog(null); };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {isAdmin && status !== "void" && (
          <Button variant="ghost" onClick={() => { setDialog("void"); }}>
            Void
          </Button>
        )}
        {status === "draft" && (
          <>
            <Button variant="secondary" onClick={onEdit}>
              Edit
            </Button>
            <Button
              loading={send.isPending}
              onClick={() => {
                send.mutate(invoice.id, { onSuccess: () => { toast("Invoice sent", "It's locked now; void it to make changes."); } });
              }}
            >
              Mark as sent
            </Button>
          </>
        )}
        {(status === "sent" || status === "overdue") && (
          <Button onClick={() => { setDialog("paid"); }}>Mark as paid</Button>
        )}
      </div>
      {send.isError && <Alert>{getErrorMessage(send.error)}</Alert>}
      {dialog === "paid" && <MarkPaidDialog invoice={invoice} onClose={close} />}
      {dialog === "void" && <VoidInvoiceDialog invoice={invoice} onClose={close} />}
    </div>
  );
}
