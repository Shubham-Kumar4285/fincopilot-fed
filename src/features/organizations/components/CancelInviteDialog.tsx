import { getErrorMessage } from "@/shared/api/errors";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { useToast } from "@/shared/ui/toast-context";

import { useCancelInviteMutation } from "../api";
import type { OrgInvite } from "../api";

interface CancelInviteDialogProps {
  invite: OrgInvite | null;
  orgName: string;
  onClose: () => void;
}

export function CancelInviteDialog({ invite, orgName, onClose }: CancelInviteDialogProps) {
  const mutation = useCancelInviteMutation();
  const toast = useToast();

  function close() {
    mutation.reset();
    onClose();
  }

  return (
    <Dialog open={invite !== null} title="Cancel invite?" onClose={close}>
      {mutation.isError && <Alert>{getErrorMessage(mutation.error)}</Alert>}
      <p className="text-[13px] text-slate-600">
        The link we emailed to <strong>{invite?.email}</strong> will stop working, so they won&apos;t be able to
        join {orgName}. You can invite them again later.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>
          Keep invite
        </Button>
        <Button
          variant="destructive"
          loading={mutation.isPending}
          onClick={() => {
            if (!invite) return;
            mutation.mutate(invite.id, {
              onSuccess: () => {
                toast("Invite cancelled", `${invite.email} can no longer use their invite link.`);
                close();
              },
            });
          }}
        >
          Cancel invite
        </Button>
      </div>
    </Dialog>
  );
}
