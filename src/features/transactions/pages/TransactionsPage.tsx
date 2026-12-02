import { Plus } from "lucide-react";
import { useState } from "react";

import { useSearchParamChoice } from "@/shared/hooks/use-search-param-choice";
import { Button } from "@/shared/ui/Button";
import { FilterTabs } from "@/shared/ui/FilterTabs";
import type { FilterOption } from "@/shared/ui/FilterTabs";
import { PageHeader } from "@/shared/ui/PageHeader";

import type { EntryType } from "../api";
import { ENTRY_TYPES } from "../api";
import { AddEntryDialog } from "../components/AddEntryDialog";
import { LedgerList } from "../components/LedgerList";

const TYPE_FILTERS: readonly FilterOption<EntryType>[] = [
  { value: undefined, label: "All" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expenses" },
];

export function TransactionsPage() {
  const type = useSearchParamChoice("type", ENTRY_TYPES);
  const [isAdding, setIsAdding] = useState(false);
  const openAdd = () => { setIsAdding(true); };

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 p-5 sm:p-8">
      <PageHeader
        title="Transactions"
        description="Your ledger: every amount in and out. Entries are never edited, only reversed."
        action={<Button onClick={openAdd}><Plus size={16} aria-hidden /> Add entry</Button>}
      />
      <section className="min-h-[300px] overflow-hidden rounded-card border border-line bg-surface" aria-label="Your ledger">
        <FilterTabs label="Filter entries" param="type" options={TYPE_FILTERS} />
        <LedgerList type={type} onAdd={openAdd} />
      </section>
      {isAdding && <AddEntryDialog onClose={() => { setIsAdding(false); }} />}
    </div>
  );
}
