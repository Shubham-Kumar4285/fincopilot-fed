/**
 * The invoice form. Limits MUST equal backend/app/modules/invoices/schemas.py (InvoiceCreate):
 * 1–200 lines; description 1–500; quantity > 0 with ≤ 3 decimals (Numeric 14,3); unit price ≥ 0
 * with ≤ 2 decimals (Numeric 14,2); tax rate 0–100 with ≤ 2 decimals; 3-letter currency;
 * due date on or after the issue date.
 */
import { z } from "zod";

import { isIsoDate } from "@/shared/lib/date";
import { isMoneyInput } from "@/shared/lib/money";

const QUANTITY = /^\d{1,11}(\.\d{1,3})?$/;
const TAX_RATE = /^(\d{1,3})(\.(\d{1,2}))?$/;

/** "18" / "12.5" / "100" → true, "100.01" / "-1" / "1.234" → false. Compares digits, not floats. */
export function isTaxRate(value: string): boolean {
  const match = TAX_RATE.exec(value);
  if (!match) return false;
  const whole = Number(match[1]);
  const fraction = match[3] ?? "";
  return whole < 100 || (whole === 100 && /^0*$/.test(fraction));
}

const lineItemSchema = z.object({
  description: z.string().trim().min(1, "Describe the work.").max(500, "Up to 500 characters."),
  quantity: z
    .string()
    .trim()
    .refine((value) => QUANTITY.test(value) && /[1-9]/.test(value), "Enter a quantity above 0 (up to 3 decimals)."),
  unit_price: z.string().trim().refine(isMoneyInput, "Enter a price like 1500.00."),
});

export const invoiceFormSchema = z
  .object({
    client_id: z.string().min(1, "Choose a client."),
    issue_date: z.string().refine(isIsoDate, "Enter a valid date."),
    due_date: z.string().refine((value) => value === "" || isIsoDate(value), "Enter a valid date."),
    currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code like INR."),
    tax_rate: z.string().trim().refine(isTaxRate, "Enter a rate from 0 to 100, like 18."),
    line_items: z.array(lineItemSchema).min(1, "Add at least one line.").max(200, "Up to 200 lines."),
  })
  .refine((v) => v.due_date === "" || !isIsoDate(v.issue_date) || v.due_date >= v.issue_date, {
    path: ["due_date"],
    message: "The due date can't be before the issue date.",
  });

export type InvoiceFormInput = z.input<typeof invoiceFormSchema>;
export type InvoiceFormValues = z.output<typeof invoiceFormSchema>;
export type LineItemInput = InvoiceFormInput["line_items"][number];

export const emptyLine = (): LineItemInput => ({ description: "", quantity: "1", unit_price: "" });
