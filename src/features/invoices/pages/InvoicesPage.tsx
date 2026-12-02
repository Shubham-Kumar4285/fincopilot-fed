import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { PATHS } from "@/shared/config/paths";
import { Button } from "@/shared/ui/Button";
import { FilterTabs } from "@/shared/ui/FilterTabs";
import { PageHeader } from "@/shared/ui/PageHeader";

import { InvoiceList } from "../components/InvoiceList";
import { STATUS_FILTERS, useStatusFilter } from "../use-status-filter";

export function InvoicesPage() {
  const status = useStatusFilter();
  const navigate = useNavigate();
  const create = () => void navigate(PATHS.newInvoice);

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 p-5 sm:p-8">
      <PageHeader
        title="Invoices"
        description="Bill your clients. Paid invoices go into your ledger automatically."
        action={<Button onClick={create}><Plus size={16} aria-hidden /> New invoice</Button>}
      />
      <section className="min-h-[300px] overflow-hidden rounded-card border border-line bg-surface" aria-label="Your invoices">
        <FilterTabs label="Filter invoices" param="status" options={STATUS_FILTERS} />
        <InvoiceList status={status} onCreate={create} />
      </section>
    </div>
  );
}
