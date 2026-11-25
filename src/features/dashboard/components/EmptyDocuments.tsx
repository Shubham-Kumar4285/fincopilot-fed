import { FileText, Upload } from "lucide-react";
import { Link } from "react-router-dom";

import { PATHS } from "@/shared/config/paths";
import { buttonClasses } from "@/shared/ui/button-classes";

export function EmptyDocuments({ hasDocuments }: { hasDocuments: boolean }) {
  return (
    <div className="flex min-h-[390px] flex-col items-center justify-center gap-2 rounded-card border border-line bg-surface p-8 text-center">
      <span className="mb-2 grid size-12 place-items-center rounded-full bg-muted text-secondary" aria-hidden>
        <FileText size={22} />
      </span>
      <h2 className="text-lg">{hasDocuments ? "Your documents" : "Nothing here yet"}</h2>
      <p className="text-secondary">
        {hasDocuments
          ? "Upload more invoices and receipts, or check the ones waiting for review."
          : "Upload your first invoice or receipt to get started."}
      </p>
      <Link to={PATHS.documents} className={buttonClasses("primary", false, "mt-3")}>
        <Upload size={16} aria-hidden /> {hasDocuments ? "Go to documents" : "Upload document"}
      </Link>
    </div>
  );
}
