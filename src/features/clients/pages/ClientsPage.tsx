import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";

import { ClientFormDialog } from "../components/ClientFormDialog";
import { ClientList } from "../components/ClientList";

export function ClientsPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q")?.trim() ?? "";
  const [isAdding, setIsAdding] = useState(false);
  const openAdd = () => { setIsAdding(true); };

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 p-5 sm:p-8">
      <PageHeader
        title="Clients"
        description="The people and companies you invoice."
        action={<Button onClick={openAdd}><Plus size={16} aria-hidden /> Add client</Button>}
      />
      <section className="min-h-[300px] overflow-hidden rounded-card border border-line bg-surface" aria-label="Your clients">
        <form
          role="search"
          className="flex items-center gap-2 border-b border-line px-3 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            const q = new FormData(event.currentTarget).get("q");
            setParams(typeof q === "string" && q.trim() ? { q: q.trim() } : {}, { replace: true });
          }}
        >
          <Search size={16} className="text-secondary" aria-hidden />
          <input
            name="q"
            type="search"
            defaultValue={search}
            maxLength={100}
            aria-label="Search clients"
            placeholder="Search by name"
            className="h-8 flex-1 bg-transparent text-sm outline-none"
          />
        </form>
        <ClientList search={search} onAdd={openAdd} />
      </section>
      {isAdding && <ClientFormDialog open onClose={() => { setIsAdding(false); }} />}
    </div>
  );
}
