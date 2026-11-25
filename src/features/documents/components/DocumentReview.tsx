import { ArrowLeft, RotateCw, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";

import { getErrorMessage } from "@/shared/api/errors";
import { PATHS } from "@/shared/config/paths";
import { formatDateTime } from "@/shared/lib/date";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";

import type { DocumentItem } from "../api";
import { useReprocessDocumentMutation } from "../api";
import { documentWarnings } from "../format";
import type { ExtractionField } from "../schemas";
import { DeleteDocumentDialog } from "./DeleteDocumentDialog";
import { DocumentPreview } from "./DocumentPreview";
import { DocumentStatusBadge } from "./DocumentStatusBadge";
import { ExtractionForm } from "./ExtractionForm";

interface DocumentReviewProps {
  doc: DocumentItem;
  onRefresh: () => void;
}

/** Page preview (left) and the extracted fields (right); focusing a field highlights it on the page. */
export function DocumentReview({ doc, onRefresh }: DocumentReviewProps) {
  const [activeField, setActiveField] = useState<ExtractionField | null>(null);
  const [page, setPage] = useState(0);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const lastRefreshAt = useRef(0);
  const reprocess = useReprocessDocumentMutation();
  const evidence = doc.extraction?.field_evidence ?? {};
  const canReprocess = doc.status === "needs_review" || doc.status === "failed";

  /** Preview links expire after a few minutes: get fresh ones, but at most once a minute (no loops). */
  const handleImageError = () => {
    if (Date.now() - lastRefreshAt.current < 60_000) return;
    lastRefreshAt.current = Date.now();
    onRefresh();
  };

  const handleFieldFocus = (field: ExtractionField) => {
    setActiveField(field);
    const where = evidence[field];
    if (where) setPage(where.page);
  };

  const handleSelectField = (field: ExtractionField) => {
    handleFieldFocus(field);
    const input = formRef.current?.elements.namedItem(field);
    if (input instanceof HTMLInputElement) input.focus();
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 p-5 sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={PATHS.documents} className="grid size-8 place-items-center rounded-control text-secondary hover:bg-muted hover:text-text" aria-label="Back to documents">
          <ArrowLeft size={16} aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg">{doc.file.filename}</h2>
          <p className="text-xs text-secondary">Added {formatDateTime(doc.created_at)}</p>
        </div>
        <DocumentStatusBadge doc={doc} />
        {canReprocess && (
          <Button variant="secondary" loading={reprocess.isPending} onClick={() => { reprocess.mutate(doc.id); }}>
            <RotateCw size={14} aria-hidden /> Read again
          </Button>
        )}
        {doc.status !== "confirmed" && (
          <Button variant="ghost" aria-label="Delete document" onClick={() => { setIsDeleteOpen(true); }}>
            <Trash2 size={16} aria-hidden />
          </Button>
        )}
      </div>

      {reprocess.isError && <Alert>{getErrorMessage(reprocess.error)}</Alert>}
      {doc.status === "failed" && (
        <Alert title="FinCopilot couldn't read this document">
          {doc.failure_detail ?? "You can fill in the fields yourself, or try reading it again."}
        </Alert>
      )}
      {doc.status === "needs_review" && doc.failure_detail && <Alert tone="warning">{doc.failure_detail}</Alert>}
      {doc.status === "confirmed" && doc.confirmed_at && (
        <Alert tone="success">Confirmed {formatDateTime(doc.confirmed_at)}. These figures are locked.</Alert>
      )}
      {documentWarnings(doc.extraction).map((warning) => (
        <Alert key={warning} tone="warning">{warning.charAt(0).toUpperCase() + warning.slice(1)}</Alert>
      ))}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="lg:sticky lg:top-20">
          <DocumentPreview
            filename={doc.file.filename}
            pages={doc.pages ?? []}
            page={page}
            onPageChange={setPage}
            evidence={evidence}
            activeField={activeField}
            onSelectField={handleSelectField}
            onImageError={handleImageError}
          />
        </div>
        <ExtractionForm key={doc.extraction?.id ?? "none"} doc={doc} formRef={formRef} onFieldFocus={handleFieldFocus} />
      </div>

      <DeleteDocumentDialog open={isDeleteOpen} documentId={doc.id} filename={doc.file.filename} onClose={() => { setIsDeleteOpen(false); }} />
    </div>
  );
}
