import { AlertCircle, FileText } from "lucide-react";
import { Link } from "react-router-dom";

import { getErrorMessage } from "@/shared/api/errors";
import { documentPath } from "@/shared/config/paths";
import { formatCalendarDate, formatDate } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { Button } from "@/shared/ui/Button";
import { StateMessage } from "@/shared/ui/StateMessage";
import { TableSkeleton } from "@/shared/ui/TableSkeleton";

import type { DocumentFilter } from "../api";
import { useDocumentsQuery } from "../api";
import { DocumentStatusBadge } from "./DocumentStatusBadge";

const EMPTY_TEXT: Record<NonNullable<DocumentFilter> | "all", { title: string; description: string }> = {
  all: { title: "No documents yet", description: "Upload an invoice or receipt above. FinCopilot reads it, you check and confirm." },
  needs_review: { title: "Nothing to review", description: "Documents waiting for your check will show up here." },
  confirmed: { title: "No confirmed documents", description: "Documents you confirm will show up here." },
  failed: { title: "No failed documents", description: "Documents FinCopilot couldn't read will show up here." },
};

/** The workspace's documents, newest first, paged with the backend cursor. */
export function DocumentList({ status }: { status: DocumentFilter }) {
  const docs = useDocumentsQuery(status);
  const items = docs.data?.pages.flatMap((page) => page.items) ?? [];

  if (docs.isPending) return <TableSkeleton />;
  if (docs.isError && !docs.data) {
    return (
      <StateMessage
        icon={<AlertCircle size={20} />}
        title="Documents couldn't be loaded"
        description={getErrorMessage(docs.error)}
        actionLabel="Try again"
        onAction={() => void docs.refetch()}
      />
    );
  }
  if (items.length === 0) {
    const empty = EMPTY_TEXT[status ?? "all"];
    return <StateMessage icon={<FileText size={20} />} title={empty.title} description={empty.description} />;
  }

  return (
    <>
      <div className="hidden grid-cols-[minmax(0,1fr)_110px_130px_150px] gap-4 border-b border-line px-4 py-2.5 text-xs font-medium text-secondary md:grid">
        <span>Document</span>
        <span>Date</span>
        <span className="text-right">Total</span>
        <span>Status</span>
      </div>
      <ul aria-label="Documents">
        {items.map((doc) => {
          const ext = doc.extraction;
          return (
            <li key={doc.id} className="border-b border-line last:border-b-0">
              <Link
                to={documentPath(doc.id)}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted md:grid-cols-[minmax(0,1fr)_110px_130px_150px]"
              >
                <span className="min-w-0">
                  <strong className="block truncate text-[13px]">{ext?.vendor_name ?? doc.file.filename}</strong>
                  <small className="block truncate text-xs text-secondary">
                    {ext?.vendor_name ? doc.file.filename : `Added ${formatDate(doc.created_at)}`}
                    {ext?.invoice_number && ` · ${ext.invoice_number}`}
                  </small>
                </span>
                <span className="hidden text-[13px] text-secondary md:block">{formatCalendarDate(ext?.document_date)}</span>
                <span className="text-right text-[13px] font-medium tabular-nums">{formatMoney(ext?.total, ext?.currency)}</span>
                <span className="col-span-2 md:col-span-1">
                  <DocumentStatusBadge doc={doc} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {docs.hasNextPage && (
        <div className="border-t border-line p-3 text-center">
          <Button variant="secondary" loading={docs.isFetchingNextPage} onClick={() => void docs.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
      {docs.isFetchNextPageError && (
        <p role="alert" className="border-t border-line p-3 text-center text-xs text-danger">
          More documents couldn&apos;t be loaded. Try again.
        </p>
      )}
    </>
  );
}
