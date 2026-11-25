import { useSearchParams } from "react-router-dom";

import { cn } from "@/shared/lib/cn";

import { STATUS_FILTERS, useStatusFilter } from "../use-status-filter";

export function StatusFilter() {
  const [params, setParams] = useSearchParams();
  const active = useStatusFilter();

  return (
    <div className="flex gap-1 border-b border-line px-3 py-2" role="group" aria-label="Filter documents">
      {STATUS_FILTERS.map((filter) => (
        <button
          key={filter.label}
          type="button"
          aria-pressed={active === filter.value}
          className={cn(
            "h-8 rounded-control px-3 text-[13px] font-medium",
            active === filter.value ? "bg-muted text-text" : "text-secondary hover:bg-muted hover:text-text",
          )}
          onClick={() => {
            const next = new URLSearchParams(params);
            if (filter.value) next.set("status", filter.value);
            else next.delete("status");
            setParams(next, { replace: true });
          }}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
