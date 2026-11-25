import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";

import { cn } from "@/shared/lib/cn";

import type { FieldEvidence, PagePreview } from "../api";
import { FIELD_LABELS } from "../fields";
import type { ExtractionField } from "../schemas";

interface DocumentPreviewProps {
  filename: string;
  pages: PagePreview[];
  page: number;
  onPageChange: (page: number) => void;
  evidence: Record<string, FieldEvidence>;
  activeField: ExtractionField | null;
  onSelectField: (field: ExtractionField) => void;
  /** Preview URLs are short-lived; the parent refetches the document to get fresh ones. */
  onImageError: () => void;
}

const isField = (name: string): name is ExtractionField => name in FIELD_LABELS;

/**
 * The document page with a box over every value FinCopilot read. Boxes are fractions of the page
 * (from the API), so they scale with the image. Clicking a box jumps to its field.
 */
export function DocumentPreview({
  filename,
  pages,
  page,
  onPageChange,
  evidence,
  activeField,
  onSelectField,
  onImageError,
}: DocumentPreviewProps) {
  const current = pages.find((p) => p.page === page) ?? pages[0];

  if (!current) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-2 rounded-card border border-line bg-surface p-6 text-center text-secondary">
        <ImageOff size={20} aria-hidden />
        <p className="text-[13px]">A preview isn&apos;t available for this document.</p>
      </div>
    );
  }

  const boxes = Object.entries(evidence).filter(
    (entry): entry is [ExtractionField, FieldEvidence & { bbox: number[] }] =>
      isField(entry[0]) && entry[1].page === current.page && Array.isArray(entry[1].bbox) && entry[1].bbox.length === 4,
  );

  return (
    <figure className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="relative">
        <img
          src={current.url}
          width={current.width}
          height={current.height}
          alt={`Page ${current.page + 1} of ${filename}`}
          className="block h-auto w-full"
          onError={onImageError}
        />
        {boxes.map(([field, ev]) => {
          const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = ev.bbox;
          const isActive = field === activeField;
          return (
            <button
              key={field}
              type="button"
              aria-label={`Show ${FIELD_LABELS[field] ?? field}`}
              title={FIELD_LABELS[field]}
              className={cn(
                "absolute rounded-sm",
                isActive ? "z-10 border-2 border-accent bg-accent/20" : "border border-accent/40 hover:bg-accent/10",
              )}
              style={{ left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` }}
              onClick={() => { onSelectField(field); }}
            />
          );
        })}
      </div>
      {pages.length > 1 && (
        <figcaption className="flex items-center justify-between border-t border-line px-3 py-2 text-xs text-secondary">
          <button type="button" className="grid size-8 place-items-center rounded-control hover:bg-muted disabled:opacity-40" aria-label="Previous page" disabled={current.page === 0} onClick={() => { onPageChange(current.page - 1); }}>
            <ChevronLeft size={16} aria-hidden />
          </button>
          <span>
            Page {current.page + 1} of {pages.length}
          </span>
          <button type="button" className="grid size-8 place-items-center rounded-control hover:bg-muted disabled:opacity-40" aria-label="Next page" disabled={current.page >= pages.length - 1} onClick={() => { onPageChange(current.page + 1); }}>
            <ChevronRight size={16} aria-hidden />
          </button>
        </figcaption>
      )}
    </figure>
  );
}
