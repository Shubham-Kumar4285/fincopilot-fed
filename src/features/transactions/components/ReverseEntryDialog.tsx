import { getErrorMessage } from "@/shared/api/errors";
import { formatMoney } from "@/shared/lib/money";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { useToast } from "@/shared/ui/toast-context";

import type { LedgerEntry } from "../api";
import { useReverseEntryMutation } from "../api";

export function ReverseEntryDialog({ entry, onClose }: { entry: LedgerEntry; onClose: () => void }) {
  const reverse = useReverseEntryMutation();
  const toast = useToast();

  return (
    <Dialog open title="Reverse this entry" onClose={onClose}>
      <p className="text-[13px] text-secondary">
        A reversing entry of <strong className="text-text">{formatMoney(`-${entry.amount}`, entry.currency)}</strong> will
        be added and this one marked voided. Both stay in the ledger, so the history is kept.
      </p>
      {reverse.isError && <Alert>{getErrorMessage(reverse.error)}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          loading={reverse.isPending}
          onClick={() => {
            reverse.mutate(entry.id, {
              onSuccess: () => {
                toast("Entry reversed");
                onClose();
              },
            });
          }}
        >
          Reverse entry
        </Button>
      </div>
    </Dialog>
  );
}
