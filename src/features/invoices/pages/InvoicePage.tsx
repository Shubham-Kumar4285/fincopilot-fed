import { AlertCircle, FileQuestion } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ApiError, getErrorMessage } from "@/shared/api/errors";
import { PATHS } from "@/shared/config/paths";
import { StateMessage } from "@/shared/ui/StateMessage";
import { TableSkeleton } from "@/shared/ui/TableSkeleton";
import { useToast } from "@/shared/ui/toast-context";

import { useInvoiceQuery } from "../api";
import { InvoiceDetail } from "../components/InvoiceDetail";
import { InvoiceForm } from "../components/InvoiceForm";

export function InvoicePage() {
  const { invoiceId = "" } = useParams();
  const invoice = useInvoiceQuery(invoiceId);
  const [isEditing, setIsEditing] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  let content;
  if (invoice.isPending) {
    content = <div className="rounded-card border border-line bg-surface"><TableSkeleton rows={6} /></div>;
  } else if (invoice.isError) {
    const isMissing = invoice.error instanceof ApiError && invoice.error.status === 404;
    content = (
      <div className="rounded-card border border-line bg-surface">
        {isMissing ? (
          <StateMessage icon={<FileQuestion size={20} />} title="Invoice not found"
            description="It may belong to another workspace." actionLabel="Back to invoices"
            onAction={() => void navigate(PATHS.invoices)} />
        ) : (
          <StateMessage icon={<AlertCircle size={20} />} title="The invoice couldn't be loaded"
            description={getErrorMessage(invoice.error)} actionLabel="Try again" onAction={() => void invoice.refetch()} />
        )}
      </div>
    );
  } else if (isEditing && invoice.data.status === "draft") {
    content = (
      <InvoiceForm
        invoice={invoice.data}
        defaultCurrency={invoice.data.currency}
        onCancel={() => { setIsEditing(false); }}
        onSaved={() => {
          toast("Draft saved");
          setIsEditing(false);
        }}
      />
    );
  } else {
    content = <InvoiceDetail invoice={invoice.data} onEdit={() => { setIsEditing(true); }} />;
  }

  return <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 p-5 sm:p-8">{content}</div>;
}
