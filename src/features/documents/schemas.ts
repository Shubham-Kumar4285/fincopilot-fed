/**
 * The review form. Limits MUST equal backend/app/modules/documents/schemas.py (ExtractionUpdate):
 * vendor_name ≤ 255, invoice_number ≤ 64, place_of_supply ≤ 64, GSTIN pattern, 3-letter currency,
 * amounts ≥ 0 with at most 12 + 2 digits.
 */
import { z } from "zod";

import { MONEY_INPUT } from "@/shared/lib/money";

export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const DOCUMENT_TYPES = ["invoice", "receipt", "bill", "other"] as const;

const text = (max: number, label: string) =>
  z.string().trim().max(max, `${label} can be up to ${max} characters.`);

const gstin = z
  .string()
  .transform((value) => value.replace(/\s/g, "").toUpperCase())
  .refine((value) => value === "" || GSTIN_PATTERN.test(value), "Enter a valid 15-character GSTIN.");

const amount = z
  .string()
  .trim()
  .refine((value) => value === "" || MONEY_INPUT.test(value), "Enter an amount like 1180.50.")
  .refine((value) => (value.replace(/[₹,\s]/g, "").split(".")[0]?.length ?? 0) <= 12, "Amount is too large.");

const isoDate = z
  .string()
  .trim()
  .refine((value) => {
    if (value === "") return true;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return false;
    const [, y, m, d] = match.map(Number);
    const date = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1));
    return date.getUTCFullYear() === y && date.getUTCMonth() === (m ?? 1) - 1 && date.getUTCDate() === d;
  }, "Enter a valid date.");

export const extractionFormSchema = z.object({
  document_type: z.enum(DOCUMENT_TYPES),
  vendor_name: text(255, "Vendor name"),
  vendor_gstin: gstin,
  buyer_gstin: gstin,
  invoice_number: text(64, "Invoice number"),
  document_date: isoDate,
  place_of_supply: text(64, "Place of supply"),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code like INR."),
  subtotal: amount,
  cgst: amount,
  sgst: amount,
  igst: amount,
  cess: amount,
  total: amount,
});
/** Form state: every field is the text in its input. */
export type ExtractionFormInput = z.input<typeof extractionFormSchema>;
export type ExtractionFormValues = z.output<typeof extractionFormSchema>;
export type ExtractionField = keyof ExtractionFormInput;
