import { Link } from "react-router-dom";

import { PATHS } from "@/shared/config/paths";
import { formatCalendarDate, formatDateTime } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";

import type { Invoice } from "../api";
import { formatQuantity, formatRate, STATUS_LABELS } from "../format";
import { InvoiceActions } from "./InvoiceActions";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";

interface InvoiceDetailProps {
  invoice: Invoice;
  onEdit: () => void;
}

/** The invoice as the client sees it, plus what happened to it. All amounts come from the server. */
export function InvoiceDetail({ invoice, onEdit }: InvoiceDetailProps) {
  const money = (value: string) => formatMoney(value, invoice.currency);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl">{invoice.invoice_number}</h2>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <p className="mt-1 text-secondary">
            Issued {formatCalendarDate(invoice.issue_date)}
            {invoice.due_date && ` · Due ${formatCalendarDate(invoice.due_date)}`}
            {invoice.paid_on && ` · Paid ${formatCalendarDate(invoice.paid_on)}`}
          </p>
        </div>
        <InvoiceActions invoice={invoice} onEdit={onEdit} />
      </div>

      <section className="grid gap-5 rounded-card border border-line bg-surface p-5 lg:grid-cols-[minmax(0,1fr)_280px]" aria-label="Invoice">
        <div className="flex flex-col gap-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">Billed to</h3>
            <p className="mt-1 text-[13px] font-medium">{invoice.client.name}</p>
            {invoice.client.email && <p className="text-[13px] text-secondary">{invoice.client.email}</p>}
            {invoice.client.billing_address && <p className="text-[13px] text-secondary">{invoice.client.billing_address}</p>}
          </div>

          <table className="w-full text-[13px]">
            <caption className="sr-only">Line items</caption>
            <thead className="border-b border-line text-xs text-secondary">
              <tr>
                <th scope="col" className="py-2 text-left font-medium">Description</th>
                <th scope="col" className="py-2 text-right font-medium">Qty</th>
                <th scope="col" className="py-2 text-right font-medium">Unit price</th>
                <th scope="col" className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.line_items.map((line) => (
                <tr key={line.id} className="border-b border-line last:border-b-0">
                  <td className="py-2 pr-3">{line.description}</td>
                  <td className="py-2 text-right tabular-nums">{formatQuantity(line.quantity)}</td>
                  <td className="py-2 text-right tabular-nums">{money(line.unit_price)}</td>
                  <td className="py-2 text-right tabular-nums">{money(line.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto grid w-full max-w-[280px] grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[13px]">
            <dt className="text-secondary">Subtotal</dt>
            <dd className="text-right tabular-nums">{money(invoice.subtotal)}</dd>
            <dt className="text-secondary">Tax ({formatRate(invoice.tax_rate)})</dt>
            <dd className="text-right tabular-nums">{money(invoice.tax_total)}</dd>
            <dt className="border-t border-line pt-1.5 font-semibold">Total</dt>
            <dd className="border-t border-line pt-1.5 text-right font-semibold tabular-nums">{money(invoice.total)}</dd>
          </dl>
        </div>

        <aside className="flex flex-col gap-3 lg:border-l lg:border-line lg:pl-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-secondary">History</h3>
          <ol className="flex flex-col gap-2 text-[13px]" aria-label="Status history">
            {invoice.status_history.map((change) => (
              <li key={`${change.to_status}-${change.changed_at}`}>
                <strong className="font-medium">{STATUS_LABELS[change.to_status]}</strong>
                <span className="block text-xs text-secondary">
                  {formatDateTime(change.changed_at)}
                  {change.changed_by === null && change.from_status !== null && " · automatically"}
                </span>
              </li>
            ))}
          </ol>
          {invoice.payment_transaction_id && (
            <Link to={PATHS.transactions} className="text-[13px] font-medium text-accent hover:underline">
              See the payment in your ledger
            </Link>
          )}
        </aside>
      </section>
    </div>
  );
}
