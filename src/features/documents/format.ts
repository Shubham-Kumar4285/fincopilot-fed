/** Display helpers that know about documents (so they live in the feature, not shared/). */
import type { BadgeTone } from "@/shared/ui/Badge";

import type { DocumentItem, Extraction } from "./api";
import { FIELD_LABELS } from "./fields";

/**
 * "27AAPFU0939F1ZV" → "27••••••••••1ZV". A GSTIN is state code (2) + PAN (10) + 3 characters, so
 * read-only views hide the whole PAN and keep only what identifies the registration.
 */
export function maskGstin(gstin: string | null | undefined): string {
  if (!gstin) return "—";
  return gstin.length === 15 ? `${gstin.slice(0, 2)}${"•".repeat(10)}${gstin.slice(12)}` : "•".repeat(gstin.length);
}

export function statusBadge(doc: Pick<DocumentItem, "status" | "needs_attention">): { tone: BadgeTone; label: string } {
  switch (doc.status) {
    case "pending":
      return { tone: "neutral", label: "Queued" };
    case "processing":
      return { tone: "neutral", label: "Reading…" };
    case "needs_review":
      return doc.needs_attention > 0
        ? { tone: "warning", label: `${doc.needs_attention} to check` }
        : { tone: "success", label: "Ready to confirm" };
    case "confirmed":
      return { tone: "success", label: "Confirmed" };
    case "failed":
      return { tone: "danger", label: "Couldn't read" };
  }
}

/** Where a value came from, when that's worth saying next to the field. */
export function sourceLabel(source: string | null | undefined): string | null {
  switch (source) {
    case "qr":
      return "From the e-invoice QR";
    case "rules":
      return "Read from the document text";
    case "manual":
      return "Edited by you";
    default:
      return null;
  }
}

/**
 * Warnings about the whole document (e.g. "possible duplicate"). Field-level warnings are already
 * shown next to their field; the API prefixes those with the field name ("total: …").
 */
export function documentWarnings(extraction: Extraction | null | undefined): string[] {
  return (extraction?.warnings ?? []).filter((warning) => {
    const prefix = warning.split(":")[0] ?? "";
    return !(prefix in FIELD_LABELS || prefix === "document_type");
  });
}
