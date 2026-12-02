import { FilterTabs } from "@/shared/ui/FilterTabs";
import { PageHeader } from "@/shared/ui/PageHeader";

import { DocumentList } from "../components/DocumentList";
import { UploadDropzone } from "../components/UploadDropzone";
import { STATUS_FILTERS, useStatusFilter } from "../use-status-filter";

export function DocumentsPage() {
  const status = useStatusFilter();

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 p-5 sm:p-8">
      <PageHeader
        title="Documents"
        description="Upload invoices and receipts. FinCopilot reads them; you check the figures and confirm."
      />
      <UploadDropzone />
      <section className="min-h-[300px] overflow-hidden rounded-card border border-line bg-surface" aria-label="Your documents">
        <FilterTabs label="Filter documents" param="status" options={STATUS_FILTERS} />
        <DocumentList status={status} />
      </section>
    </div>
  );
}
