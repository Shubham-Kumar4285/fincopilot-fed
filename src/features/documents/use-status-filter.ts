import { useSearchParamChoice } from "@/shared/hooks/use-search-param-choice";
import type { FilterOption } from "@/shared/ui/FilterTabs";

import type { DocumentFilter } from "./api";

type FilterValue = NonNullable<DocumentFilter>;

export const STATUS_FILTERS: readonly FilterOption<FilterValue>[] = [
  { value: undefined, label: "All" },
  { value: "needs_review", label: "Needs review" },
  { value: "confirmed", label: "Confirmed" },
  { value: "failed", label: "Failed" },
];

const VALUES: readonly FilterValue[] = ["needs_review", "confirmed", "failed"];

/** The list filter lives in the URL (`?status=`), so it survives reloads and can be shared. */
export function useStatusFilter(): DocumentFilter {
  return useSearchParamChoice("status", VALUES);
}
