import { AlertCircle, FileQuestion } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { ApiError, getErrorMessage } from "@/shared/api/errors";
import { PATHS } from "@/shared/config/paths";
import { StateMessage } from "@/shared/ui/StateMessage";

import { isWorking, useDocumentQuery } from "../api";
import { DocumentReview } from "../components/DocumentReview";
import { ProcessingPanel } from "../components/ProcessingPanel";
import { ReviewSkeleton } from "../components/ReviewSkeleton";

export function DocumentReviewPage() {
  const { documentId = "" } = useParams();
  const doc = useDocumentQuery(documentId);
  const navigate = useNavigate();

  if (doc.isPending) return <ReviewSkeleton />;
  if (doc.isError) {
    const isMissing = doc.error instanceof ApiError && doc.error.status === 404;
    return (
      <div className="mx-auto w-full max-w-[720px] p-5 sm:p-8">
        <div className="rounded-card border border-line bg-surface">
          {isMissing ? (
            <StateMessage
              icon={<FileQuestion size={20} />}
              title="Document not found"
              description="It may have been deleted, or it belongs to another workspace."
              actionLabel="Back to documents"
              onAction={() => void navigate(PATHS.documents)}
            />
          ) : (
            <StateMessage
              icon={<AlertCircle size={20} />}
              title="The document couldn't be loaded"
              description={getErrorMessage(doc.error)}
              actionLabel="Try again"
              onAction={() => void doc.refetch()}
            />
          )}
        </div>
      </div>
    );
  }
  if (isWorking(doc.data.status)) {
    return (
      <div className="mx-auto w-full max-w-[720px] p-5 sm:p-8">
        <ProcessingPanel doc={doc.data} />
      </div>
    );
  }
  return <DocumentReview doc={doc.data} onRefresh={() => void doc.refetch()} />;
}
