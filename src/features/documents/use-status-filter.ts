import { useSearchParams } from "react-router-dom";

import type { DocumentFilter } from "./api";

export const STATUS_FILTERS: readonly { value: DocumentFilter; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "needs_review", label: "Needs review" },
  { value: "confirmed", label: "Confirmed" },
  { value: "failed", label: "Failed" },
];

/** The list filter lives in the URL (`?status=`), so it survives reloads and can be shared. */
export function useStatusFilter(): DocumentFilter {
  const [params] = useSearchParams();
  const value = params.get("status");
  return STATUS_FILTERS.find((filter) => filter.value === value)?.value;
}
