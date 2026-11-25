import { LoaderCircle } from "lucide-react";

import type { DocumentItem } from "../api";

/** Shown while the worker reads the document; the query polls and swaps this out when it's done. */
export function ProcessingPanel({ doc }: { doc: DocumentItem }) {
  return (
    <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-card border border-line bg-surface p-8 text-center" role="status">
      <LoaderCircle className="animate-spin-fast text-accent motion-reduce:animate-none" size={28} aria-hidden />
      <h2 className="text-base">{doc.status === "pending" ? "Waiting to be read" : "Reading your document"}</h2>
      <p className="max-w-sm text-[13px] text-secondary">
        FinCopilot is finding the text in <strong className="text-text">{doc.file.filename}</strong>, checking GST
        numbers and making sure the totals add up. This usually takes under a minute. You can leave this page.
      </p>
    </div>
  );
}
