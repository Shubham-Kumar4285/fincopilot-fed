import { AlertCircle, Pencil, Users } from "lucide-react";
import { useState } from "react";

import { getErrorMessage } from "@/shared/api/errors";
import { Button } from "@/shared/ui/Button";
import { StateMessage } from "@/shared/ui/StateMessage";
import { TableSkeleton } from "@/shared/ui/TableSkeleton";

import type { Client } from "../api";
import { useClientsQuery } from "../api";
import { ClientFormDialog } from "./ClientFormDialog";

interface ClientListProps {
  search: string;
  onAdd: () => void;
}

/** The workspace's clients, alphabetical, paged with the backend cursor. */
export function ClientList({ search, onAdd }: ClientListProps) {
  const clients = useClientsQuery(search);
  const [editing, setEditing] = useState<Client | null>(null);
  const items = clients.data?.pages.flatMap((page) => page.items) ?? [];

  if (clients.isPending) return <TableSkeleton />;
  if (clients.isError && !clients.data) {
    return (
      <StateMessage
        icon={<AlertCircle size={20} />}
        title="Clients couldn't be loaded"
        description={getErrorMessage(clients.error)}
        actionLabel="Try again"
        onAction={() => void clients.refetch()}
      />
    );
  }
  if (items.length === 0) {
    return search ? (
      <StateMessage icon={<Users size={20} />} title="No matching clients" description={`Nobody's name contains “${search}”.`} />
    ) : (
      <StateMessage
        icon={<Users size={20} />}
        title="No clients yet"
        description="Add the people and companies you bill, then create invoices for them."
        actionLabel="Add client"
        onAction={onAdd}
      />
    );
  }

  return (
    <>
      <ul aria-label="Clients">
        {items.map((client) => (
          <li key={client.id} className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-b-0">
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-[13px]">{client.name}</strong>
              <small className="block truncate text-xs text-secondary">
                {[client.email, client.billing_address].filter(Boolean).join(" · ") || "No contact details"}
              </small>
            </span>
            <Button variant="ghost" aria-label={`Edit ${client.name}`} onClick={() => { setEditing(client); }}>
              <Pencil size={14} aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      {clients.hasNextPage && (
        <div className="border-t border-line p-3 text-center">
          <Button variant="secondary" loading={clients.isFetchingNextPage} onClick={() => void clients.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
      {editing && (
        <ClientFormDialog key={editing.id} open client={editing} onClose={() => { setEditing(null); }} />
      )}
    </>
  );
}
