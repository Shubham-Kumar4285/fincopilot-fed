import { useSearchParamChoice } from "@/shared/hooks/use-search-param-choice";
import type { FilterOption } from "@/shared/ui/FilterTabs";

import type { InvoiceStatus } from "./api";
import { INVOICE_STATUSES } from "./api";
import { STATUS_LABELS } from "./format";

export const STATUS_FILTERS: readonly FilterOption<InvoiceStatus>[] = [
  { value: undefined, label: "All" },
  ...INVOICE_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
];

/** The list filter lives in the URL (`?status=`), so it survives reloads and can be shared. */
export function useStatusFilter(): InvoiceStatus | undefined {
  return useSearchParamChoice("status", INVOICE_STATUSES);
}
