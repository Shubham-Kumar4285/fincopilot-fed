import { Lock } from "lucide-react";

import { SettingsLayout, useMyRole } from "@/features/organizations";
import { PageHeader } from "@/shared/ui/PageHeader";
import { StateMessage } from "@/shared/ui/StateMessage";
import { TableSkeleton } from "@/shared/ui/TableSkeleton";

import { AuditLogList } from "../components/AuditLogList";

export function AuditLogPage() {
  const { isAdmin, isPending } = useMyRole();

  return (
    <SettingsLayout>
      <PageHeader title="Audit log" description="Who changed what in this workspace, newest first." />
      <div className="min-h-[300px] overflow-hidden rounded-card border border-line bg-surface">
        {isPending && <TableSkeleton />}
        {!isPending && !isAdmin && (
          <StateMessage
            icon={<Lock size={20} />}
            title="Only owners and admins can view the audit log"
            description="Ask the workspace owner if you need to know about a change."
          />
        )}
        {!isPending && isAdmin && <AuditLogList />}
      </div>
    </SettingsLayout>
  );
}
