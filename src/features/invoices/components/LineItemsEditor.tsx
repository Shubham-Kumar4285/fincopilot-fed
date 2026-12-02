import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";

import type { LineItemInput } from "../schemas";
import { emptyLine } from "../schemas";

interface LineItemsEditorProps {
  lines: LineItemInput[];
  /** Errors keyed like the form: "line_items.0.unit_price". */
  errors: Record<string, string>;
  onChange: (lines: LineItemInput[]) => void;
}

const MAX_LINES = 200;

/** What was done and for how much. Amounts and totals are calculated by the server on save. */
export function LineItemsEditor({ lines, errors, onChange }: LineItemsEditorProps) {
  const setLine = (index: number, field: keyof LineItemInput, value: string) => {
    onChange(lines.map((line, i) => (i === index ? { ...line, [field]: value } : line)));
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-secondary">Line items</legend>
      {errors.line_items && <p role="alert" className="text-xs text-danger">{errors.line_items}</p>}
      <ol className="flex flex-col gap-3" aria-label="Line items">
        {lines.map((line, index) => {
          const n = index + 1;
          const err = (field: string) => errors[`line_items.${String(index)}.${field}`];
          return (
            <li key={index} className="grid grid-cols-2 gap-3 rounded-control border border-line p-3 sm:grid-cols-[minmax(0,1fr)_96px_140px_auto] sm:items-start">
              {/* Short visible labels keep every row on one line; screen readers still hear "Line 2 quantity". */}
              <div className="col-span-2 sm:col-span-1">
                <Field label="Description" aria-label={`Line ${String(n)} description`} value={line.description}
                  error={err("description")} placeholder="e.g. Logo design" maxLength={500}
                  onChange={(event) => { setLine(index, "description", event.target.value); }} />
              </div>
              <Field label="Quantity" aria-label={`Line ${String(n)} quantity`} value={line.quantity} error={err("quantity")}
                inputMode="decimal" className="text-right tabular-nums"
                onChange={(event) => { setLine(index, "quantity", event.target.value); }} />
              <Field label="Unit price" aria-label={`Line ${String(n)} unit price`} value={line.unit_price}
                error={err("unit_price")} inputMode="decimal" placeholder="e.g. 1500" className="text-right tabular-nums"
                onChange={(event) => { setLine(index, "unit_price", event.target.value); }} />
              {/* Same label-row spacer as Field, so the button lines up with the inputs exactly. */}
              <div className="col-span-2 flex flex-col items-end gap-1.5 sm:col-span-1">
                <span aria-hidden className="invisible hidden text-[13px] font-medium sm:block">&nbsp;</span>
                <Button
                  variant="ghost"
                  aria-label={`Remove line ${String(n)}`}
                  disabled={lines.length === 1}
                  onClick={() => { onChange(lines.filter((_, i) => i !== index)); }}
                >
                  <Trash2 size={14} aria-hidden />
                  <span className="sm:hidden">Remove</span>
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      <div>
        <Button variant="secondary" disabled={lines.length >= MAX_LINES} onClick={() => { onChange([...lines, emptyLine()]); }}>
          <Plus size={14} aria-hidden /> Add line
        </Button>
      </div>
    </fieldset>
  );
}
