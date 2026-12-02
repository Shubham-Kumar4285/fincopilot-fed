import { AlertCircle, CircleDollarSign, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useMyRole } from "@/features/organizations";
import { getErrorMessage } from "@/shared/api/errors";
import { documentPath, invoicePath } from "@/shared/config/paths";
import { cn } from "@/shared/lib/cn";
import { formatCalendarDate } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { StateMessage } from "@/shared/ui/StateMessage";
import { TableSkeleton } from "@/shared/ui/TableSkeleton";

import type { EntryType, LedgerEntry } from "../api";
import { canReverse, useLedgerQuery } from "../api";
import { ReverseEntryDialog } from "./ReverseEntryDialog";

const SOURCE_LABELS: Record<LedgerEntry["source_type"], string> = {
  invoice: "Invoice",
  document: "Document",
  manual: "Manual",
};

function SourceLink({ entry }: { entry: LedgerEntry }) {
  const label = SOURCE_LABELS[entry.source_type];
  if (!entry.source_id) return <span>{label}</span>;
  const to = entry.source_type === "invoice" ? invoicePath(entry.source_id) : documentPath(entry.source_id);
  return <Link to={to} className="text-accent hover:underline">{label}</Link>;
}

interface LedgerListProps {
  type: EntryType | undefined;
  onAdd: () => void;
}

/** Newest business date first. Reversals show as negative amounts; voided originals are struck through. */
export function LedgerList({ type, onAdd }: LedgerListProps) {
  const ledger = useLedgerQuery(type);
  const { isAdmin } = useMyRole();
  const [reversing, setReversing] = useState<LedgerEntry | null>(null);
  const items = ledger.data?.pages.flatMap((page) => page.items) ?? [];

  if (ledger.isPending) return <TableSkeleton />;
  if (ledger.isError && !ledger.data) {
    return (
      <StateMessage icon={<AlertCircle size={20} />} title="The ledger couldn't be loaded"
        description={getErrorMessage(ledger.error)} actionLabel="Try again" onAction={() => void ledger.refetch()} />
    );
  }
  if (items.length === 0) {
    return type ? (
      <StateMessage icon={<CircleDollarSign size={20} />} title={`No ${type} yet`}
        description={`${type === "income" ? "Paid invoices" : "Confirmed documents"} and manual entries show up here.`} />
    ) : (
      <StateMessage icon={<CircleDollarSign size={20} />} title="Your ledger is empty"
        description="Paid invoices and confirmed documents are added automatically. You can also add an entry yourself."
        actionLabel="Add entry" onAction={onAdd} />
    );
  }

  return (
    <>
      <div className="hidden grid-cols-[110px_minmax(0,1fr)_100px_90px_130px_40px] gap-4 border-b border-line px-4 py-2.5 text-xs font-medium text-secondary md:grid">
        <span>Date</span>
        <span>Description</span>
        <span>Source</span>
        <span>Type</span>
        <span className="text-right">Amount</span>
        <span className="sr-only">Actions</span>
      </div>
      <ul aria-label="Ledger entries">
        {items.map((entry) => {
          const isVoided = entry.status === "voided";
          return (
            <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-line px-4 py-3 text-[13px] last:border-b-0 md:grid-cols-[110px_minmax(0,1fr)_100px_90px_130px_40px]">
              <span className="text-secondary">{formatCalendarDate(entry.occurred_on)}</span>
              <span className={cn("min-w-0 truncate", isVoided && "text-secondary line-through")}>
                {entry.description ?? "—"}
                {isVoided && <span className="sr-only"> (voided)</span>}
              </span>
              <span className="text-secondary"><SourceLink entry={entry} /></span>
              <span>
                <Badge tone={entry.reverses_id ? "neutral" : entry.type === "income" ? "success" : "warning"}>
                  {entry.reverses_id ? "Reversal" : entry.type === "income" ? "Income" : "Expense"}
                </Badge>
              </span>
              <span className={cn("text-right font-medium tabular-nums", isVoided && "text-secondary line-through")}>
                {formatMoney(entry.amount, entry.currency)}
              </span>
              <span className="text-right">
                {isAdmin && canReverse(entry) && (
                  <Button variant="ghost" aria-label={`Reverse ${entry.description ?? "entry"}`} onClick={() => { setReversing(entry); }}>
                    <Undo2 size={14} aria-hidden />
                  </Button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {ledger.hasNextPage && (
        <div className="border-t border-line p-3 text-center">
          <Button variant="secondary" loading={ledger.isFetchingNextPage} onClick={() => void ledger.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
      {reversing && <ReverseEntryDialog key={reversing.id} entry={reversing} onClose={() => { setReversing(null); }} />}
    </>
  );
}
