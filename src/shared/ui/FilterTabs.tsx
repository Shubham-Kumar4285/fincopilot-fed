import { useSearchParams } from "react-router-dom";

import { useSearchParamChoice } from "@/shared/hooks/use-search-param-choice";
import { cn } from "@/shared/lib/cn";

export interface FilterOption<T extends string> {
  /** `undefined` is the "All" option (the param is removed from the URL). */
  value: T | undefined;
  label: string;
}

interface FilterTabsProps<T extends string> {
  /** Accessible name of the group, e.g. "Filter invoices". */
  label: string;
  /** The URL search param holding the choice. */
  param: string;
  options: readonly FilterOption<T>[];
}

/** A row of toggle buttons that keeps the selected filter in the URL. */
export function FilterTabs<T extends string>({ label, param, options }: FilterTabsProps<T>) {
  const [params, setParams] = useSearchParams();
  const choices = options.flatMap((option) => (option.value === undefined ? [] : [option.value]));
  const active = useSearchParamChoice(param, choices);

  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={active === option.value}
          className={cn(
            "h-8 shrink-0 rounded-control px-3 text-[13px] font-medium",
            active === option.value ? "bg-muted text-text" : "text-secondary hover:bg-muted hover:text-text",
          )}
          onClick={() => {
            const next = new URLSearchParams(params);
            next.delete("cursor");
            if (option.value) next.set(param, option.value);
            else next.delete(param);
            setParams(next, { replace: true });
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
