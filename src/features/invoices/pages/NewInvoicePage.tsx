import { useNavigate } from "react-router-dom";

import { useCurrentOrgQuery } from "@/features/organizations";
import { invoicePath, PATHS } from "@/shared/config/paths";
import { PageHeader } from "@/shared/ui/PageHeader";
import { useToast } from "@/shared/ui/toast-context";

import { InvoiceForm } from "../components/InvoiceForm";

export function NewInvoicePage() {
  const org = useCurrentOrgQuery(); // already loaded by the RequireOrg guard
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-6 p-5 sm:p-8">
      <PageHeader title="New invoice" description="Saved as a draft. You can check it before marking it sent." />
      <InvoiceForm
        defaultCurrency={org.data?.base_currency ?? "INR"}
        onCancel={() => void navigate(PATHS.invoices)}
        onSaved={(invoice) => {
          toast(`Draft ${invoice.invoice_number} created`);
          void navigate(invoicePath(invoice.id), { replace: true });
        }}
      />
    </div>
  );
}
