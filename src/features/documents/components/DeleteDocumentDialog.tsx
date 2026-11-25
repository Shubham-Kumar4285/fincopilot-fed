import { useNavigate } from "react-router-dom";

import { getErrorMessage } from "@/shared/api/errors";
import { PATHS } from "@/shared/config/paths";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { useToast } from "@/shared/ui/toast-context";

import { useDeleteDocumentMutation } from "../api";

interface DeleteDocumentDialogProps {
  open: boolean;
  documentId: string;
  filename: string;
  onClose: () => void;
}

export function DeleteDocumentDialog({ open, documentId, filename, onClose }: DeleteDocumentDialogProps) {
  const remove = useDeleteDocumentMutation();
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <Dialog open={open} title="Delete document" onClose={onClose}>
      <p className="text-[13px] text-secondary">
        <strong className="text-text">{filename}</strong> and everything read from it will be deleted. This can&apos;t
        be undone.
      </p>
      {remove.isError && <Alert>{getErrorMessage(remove.error)}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          loading={remove.isPending}
          onClick={() => {
            remove.mutate(documentId, {
              onSuccess: () => {
                toast("Document deleted");
                void navigate(PATHS.documents, { replace: true });
              },
            });
          }}
        >
          Delete
        </Button>
      </div>
    </Dialog>
  );
}
