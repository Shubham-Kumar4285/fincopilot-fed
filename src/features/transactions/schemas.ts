/**
 * Manual ledger entry. Limits MUST equal backend/app/modules/transactions/schemas.py
 * (TransactionCreate): type income|expense, amount > 0 with ≤ 2 decimals (Numeric 14,2),
 * description ≤ 500, date not in the future (checked by the server too).
 */
import { z } from "zod";

import { isIsoDate, todayIsoDate } from "@/shared/lib/date";
import { isMoneyInput, toDecimalString } from "@/shared/lib/money";

export const entryFormSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z
    .string()
    .trim()
    .refine(isMoneyInput, "Enter an amount like 1250.50.")
    .refine((value) => !isMoneyInput(value) || /[1-9]/.test(toDecimalString(value) ?? ""), "The amount must be above 0."),
  occurred_on: z
    .string()
    .refine(isIsoDate, "Enter a valid date.")
    .refine((value) => !isIsoDate(value) || value <= todayIsoDate(), "The date can't be in the future."),
  description: z.string().trim().max(500, "Up to 500 characters."),
});

export type EntryFormInput = z.input<typeof entryFormSchema>;
export type EntryFormValues = z.output<typeof entryFormSchema>;
