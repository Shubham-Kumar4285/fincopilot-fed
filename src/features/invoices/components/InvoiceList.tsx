import { AlertCircle, ReceiptText } from "lucide-react";
import { Link } from "react-router-dom";

import { getErrorMessage } from "@/shared/api/errors";
import { invoicePath } from "@/shared/config/paths";
import { formatCalendarDate } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { Button } from "@/shared/ui/Button";
import { StateMessage } from "@/shared/ui/StateMessage";
import { TableSkeleton } from "@/shared/ui/TableSkeleton";

import type { InvoiceStatus } from "../api";
import { useInvoicesQuery } from "../api";
import { STATUS_LABELS } from "../format";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";

interface InvoiceListProps {
  status: InvoiceStatus | undefined;
  onCreate: () => void;
}

/** The workspace's invoices, newest first, paged with the backend cursor. */
export function InvoiceList({ status, onCreate }: InvoiceListProps) {
  const invoices = useInvoicesQuery(status);
  const items = invoices.data?.pages.flatMap((page) => page.items) ?? [];

  if (invoices.isPending) return <TableSkeleton />;
  if (invoices.isError && !invoices.data) {
    return (
      <StateMessage
        icon={<AlertCircle size={20} />}
        title="Invoices couldn't be loaded"
        description={getErrorMessage(invoices.error)}
        actionLabel="Try again"
        onAction={() => void invoices.refetch()}
      />
    );
  }
  if (items.length === 0) {
    return status ? (
      <StateMessage
        icon={<ReceiptText size={20} />}
        title={`No ${STATUS_LABELS[status].toLowerCase()} invoices`}
        description="Invoices with this status will show up here."
      />
    ) : (
      <StateMessage
        icon={<ReceiptText size={20} />}
        title="No invoices yet"
        description="Create a draft, check it, then send it to your client."
        actionLabel="New invoice"
        onAction={onCreate}
      />
    );
  }

  return (
    <>
      <div className="hidden grid-cols-[minmax(0,1fr)_110px_110px_130px_90px] gap-4 border-b border-line px-4 py-2.5 text-xs font-medium text-secondary md:grid">
        <span>Invoice</span>
        <span>Issued</span>
        <span>Due</span>
        <span className="text-right">Total</span>
        <span>Status</span>
      </div>
      <ul aria-label="Invoices">
        {items.map((invoice) => (
          <li key={invoice.id} className="border-b border-line last:border-b-0">
            <Link
              to={invoicePath(invoice.id)}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted md:grid-cols-[minmax(0,1fr)_110px_110px_130px_90px]"
            >
              <span className="min-w-0">
                <strong className="block truncate text-[13px]">{invoice.client.name}</strong>
                <small className="block truncate text-xs text-secondary">{invoice.invoice_number}</small>
              </span>
              <span className="hidden text-[13px] text-secondary md:block">{formatCalendarDate(invoice.issue_date)}</span>
              <span className="hidden text-[13px] text-secondary md:block">{formatCalendarDate(invoice.due_date)}</span>
              <span className="text-right text-[13px] font-medium tabular-nums">{formatMoney(invoice.total, invoice.currency)}</span>
              <span className="col-span-2 md:col-span-1">
                <InvoiceStatusBadge status={invoice.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {invoices.hasNextPage && (
        <div className="border-t border-line p-3 text-center">
          <Button variant="secondary" loading={invoices.isFetchingNextPage} onClick={() => void invoices.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
    </>
  );
}
