/**
 * Invoices API: drafts, sending, payment and voiding.
 * Backend: backend/app/modules/invoices/api.py. Totals and tax are computed by the server; the
 * client never adds money up, it only shows what the API returns.
 */

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { transactionsKeys } from "@/features/transactions";
import { api } from "@/shared/api/client";
import type { Schema } from "@/shared/api/types";
import { toDecimalString } from "@/shared/lib/money";

import type { InvoiceFormInput, InvoiceFormValues } from "./schemas";

export type Invoice = Schema<"InvoiceResponse">;
export type InvoiceSummary = Schema<"InvoiceSummary">;
export type InvoiceStatus = Invoice["status"];
type InvoicePage = Schema<"InvoiceListResponse">;
type InvoiceCreate = Schema<"InvoiceCreate">;
type InvoiceUpdate = Schema<"InvoiceUpdate">;

const PAGE_SIZE = 25;

export const INVOICE_STATUSES: readonly InvoiceStatus[] = ["draft", "sent", "overdue", "paid", "void"];

// ---------------------------------------------------------------- boundary validation

/** Invoice money drives what users bill: every amount must be a plain decimal string. */
const money = z.string().regex(/^-?\d+(\.\d{1,2})?$/);
const totalsSchema = z.object({ subtotal: money, tax_total: money, total: money });
const detailSchema = totalsSchema.extend({
  tax_rate: money,
  line_items: z.array(z.object({ quantity: z.string().regex(/^\d+(\.\d{1,3})?$/), unit_price: money, amount: money })),
});

function checkedSummary<T extends InvoiceSummary>(invoice: T): T {
  totalsSchema.parse(invoice);
  return invoice;
}

function checked(invoice: Invoice): Invoice {
  detailSchema.parse(invoice);
  return invoice;
}

// ---------------------------------------------------------------- requests

const listInvoices = async (cursor: string | undefined, status: InvoiceStatus | undefined) => {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor) params.set("cursor", cursor);
  if (status) params.set("status", status);
  const page = await api.get<InvoicePage>(`/invoices?${params.toString()}`);
  page.items.forEach(checkedSummary);
  return page;
};

const invoiceUrl = (id: string) => `/invoices/${encodeURIComponent(id)}`;

const getInvoice = async (id: string) => checked(await api.get<Invoice>(invoiceUrl(id)));
const createInvoice = async (body: InvoiceCreate) => checked(await api.post<Invoice>("/invoices", body));
const updateInvoice = async ({ id, body }: { id: string; body: InvoiceUpdate }) =>
  checked(await api.patch<Invoice>(invoiceUrl(id), body));
const sendInvoice = async (id: string) => checked(await api.post<Invoice>(`${invoiceUrl(id)}/send`));
const markInvoicePaid = async ({ id, paidOn }: { id: string; paidOn: string }) =>
  checked(await api.post<Invoice>(`${invoiceUrl(id)}/mark-paid`, { paid_on: paidOn } satisfies Schema<"InvoicePayment">));
const voidInvoice = async (id: string) => checked(await api.post<Invoice>(`${invoiceUrl(id)}/void`));

// ---------------------------------------------------------------- mappers (API <-> form)

export function toFormValues(invoice: Invoice): InvoiceFormInput {
  return {
    client_id: invoice.client.id,
    issue_date: invoice.issue_date,
    due_date: invoice.due_date ?? "",
    currency: invoice.currency,
    tax_rate: invoice.tax_rate,
    line_items: invoice.line_items.map((line) => ({
      description: line.description,
      quantity: line.quantity.replace(/\.?0+$/, "") || "0",
      unit_price: line.unit_price,
    })),
  };
}

/** Form values → the API body: exact decimal strings, "" due date → null. */
export function toInvoiceBody(values: InvoiceFormValues): InvoiceCreate {
  return {
    client_id: values.client_id,
    issue_date: values.issue_date,
    due_date: values.due_date === "" ? null : values.due_date,
    currency: values.currency,
    tax_rate: values.tax_rate,
    line_items: values.line_items.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unit_price: toDecimalString(line.unit_price) ?? "0.00",
    })),
  };
}

// ---------------------------------------------------------------- keys + hooks

export const invoicesKeys = {
  all: ["invoices"] as const,
  lists: ["invoices", "list"] as const,
  list: (status: InvoiceStatus | undefined) => ["invoices", "list", { status: status ?? "all" }] as const,
  detail: (id: string) => ["invoices", "detail", id] as const,
};

export function useInvoicesQuery(status: InvoiceStatus | undefined) {
  return useInfiniteQuery({
    queryKey: invoicesKeys.list(status),
    queryFn: ({ pageParam }) => listInvoices(pageParam, status),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export function useInvoiceQuery(id: string) {
  return useQuery({ queryKey: invoicesKeys.detail(id), queryFn: () => getInvoice(id) });
}

/** After any change to one invoice: cache its new state and refresh the lists it appears in. */
function useStoreInvoice() {
  const queryClient = useQueryClient();
  return (invoice: Invoice) => {
    queryClient.setQueryData(invoicesKeys.detail(invoice.id), invoice);
    void queryClient.invalidateQueries({ queryKey: invoicesKeys.lists });
  };
}

/** Payment and voiding write to the ledger too, so its views are refreshed as well. */
function useStoreInvoiceAndLedger() {
  const store = useStoreInvoice();
  const queryClient = useQueryClient();
  return (invoice: Invoice) => {
    store(invoice);
    void queryClient.invalidateQueries({ queryKey: transactionsKeys.all });
  };
}

export function useCreateInvoiceMutation() {
  return useMutation({ mutationFn: createInvoice, onSuccess: useStoreInvoice() });
}

export function useUpdateInvoiceMutation() {
  return useMutation({ mutationFn: updateInvoice, onSuccess: useStoreInvoice() });
}

export function useSendInvoiceMutation() {
  return useMutation({ mutationFn: sendInvoice, onSuccess: useStoreInvoice() });
}

export function useMarkInvoicePaidMutation() {
  return useMutation({ mutationFn: markInvoicePaid, onSuccess: useStoreInvoiceAndLedger() });
}

export function useVoidInvoiceMutation() {
  return useMutation({ mutationFn: voidInvoice, onSuccess: useStoreInvoiceAndLedger() });
}
