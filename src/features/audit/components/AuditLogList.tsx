import { AlertCircle, History } from "lucide-react";

import { getErrorMessage } from "@/shared/api/errors";
import { formatDateTime } from "@/shared/lib/date";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/Button";
import { StateMessage } from "@/shared/ui/StateMessage";
import { TableSkeleton } from "@/shared/ui/TableSkeleton";

import { useAuditLogsQuery } from "../api";
import { describeEntry } from "../describe-entry";

/** The workspace's activity, newest first, with "Load more" paging through the backend cursor. */
export function AuditLogList() {
  const logs = useAuditLogsQuery();
  const entries = logs.data?.pages.flatMap((page) => page.items) ?? [];

  if (logs.isPending) return <TableSkeleton />;
  // A failed "Load more" also sets isError; keep the entries already shown in that case.
  if (logs.isError && !logs.data) {
    return (
      <StateMessage
        icon={<AlertCircle size={20} />}
        title="Activity couldn't be loaded"
        description={getErrorMessage(logs.error)}
        actionLabel="Try again"
        onAction={() => void logs.refetch()}
      />
    );
  }
  if (entries.length === 0) {
    return (
      <StateMessage
        icon={<History size={20} />}
        title="No activity yet"
        description="Changes to this workspace, its members and invites will show up here."
      />
    );
  }

  return (
    <>
      <ul aria-label="Workspace activity">
        {entries.map((entry) => {
          const actor = entry.actor_name ?? (entry.actor_user_id ? "A former member" : "System");
          return (
            <li key={entry.id} className="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
              <Avatar name={actor} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-text">
                  <span className="font-semibold">{actor}</span> {describeEntry(entry)}
                </p>
                <p className="mt-0.5 text-xs text-secondary">
                  <time dateTime={entry.created_at}>{formatDateTime(entry.created_at)}</time>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {logs.hasNextPage && (
        <div className="border-t border-line p-3 text-center">
          <Button variant="secondary" loading={logs.isFetchingNextPage} onClick={() => void logs.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
      {logs.isFetchNextPageError && (
        <p role="alert" className="border-t border-line p-3 text-center text-xs text-danger">
          More activity couldn&apos;t be loaded. Try again.
        </p>
      )}
    </>
  );
}
