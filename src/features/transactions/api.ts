/**
 * Ledger API: every amount in or out, from paid invoices, confirmed documents and manual entries.
 * Backend: backend/app/modules/transactions/api.py. Entries are never edited: a mistake is fixed by
 * a reversing entry (negative amount), and the original is shown as voided.
 */

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/shared/api/client";
import type { Schema } from "@/shared/api/types";
import { toDecimalString } from "@/shared/lib/money";

import type { EntryFormValues } from "./schemas";

export type LedgerEntry = Schema<"TransactionResponse">;
export type EntryType = LedgerEntry["type"];
type LedgerPage = Schema<"TransactionListResponse">;
type TransactionCreate = Schema<"TransactionCreate">;

const PAGE_SIZE = 50;

export const ENTRY_TYPES: readonly EntryType[] = ["income", "expense"];

// ---------------------------------------------------------------- boundary validation

/** Ledger amounts drive every figure the user sees: they must be plain decimal strings. */
const amountSchema = z.object({ amount: z.string().regex(/^-?\d+(\.\d{1,2})?$/) });

function checked(entry: LedgerEntry): LedgerEntry {
  amountSchema.parse(entry);
  return entry;
}

// ---------------------------------------------------------------- requests

const listEntries = async (cursor: string | undefined, type: EntryType | undefined) => {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor) params.set("cursor", cursor);
  if (type) params.set("type", type);
  const page = await api.get<LedgerPage>(`/transactions?${params.toString()}`);
  page.items.forEach(checked);
  return page;
};

const createEntry = async ({ body, idempotencyKey }: { body: TransactionCreate; idempotencyKey: string }) =>
  checked(await api.post<LedgerEntry>("/transactions", body, { idempotencyKey }));
const reverseEntry = async (id: string) =>
  checked(await api.post<LedgerEntry>(`/transactions/${encodeURIComponent(id)}/reverse`));

// ---------------------------------------------------------------- mappers + rules

export function toEntryBody(values: EntryFormValues): TransactionCreate {
  return {
    type: values.type,
    amount: toDecimalString(values.amount) ?? "0.00",
    occurred_on: values.occurred_on,
    description: values.description === "" ? null : values.description,
  };
}

/** Same rule as the server: posted, not itself a reversal, and not an invoice payment (void the invoice). */
export function canReverse(entry: LedgerEntry): boolean {
  return entry.status === "posted" && (entry.reverses_id ?? null) === null && entry.source_type !== "invoice";
}

// ---------------------------------------------------------------- keys + hooks

export const transactionsKeys = {
  all: ["transactions"] as const,
  list: (type: EntryType | undefined) => ["transactions", "list", { type: type ?? "all" }] as const,
};

export function useLedgerQuery(type: EntryType | undefined) {
  return useInfiniteQuery({
    queryKey: transactionsKeys.list(type),
    queryFn: ({ pageParam }) => listEntries(pageParam, type),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export function useCreateEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEntry,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: transactionsKeys.all }),
  });
}

export function useReverseEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: reverseEntry,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: transactionsKeys.all }),
  });
}
