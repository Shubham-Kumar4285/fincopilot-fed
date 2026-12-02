/**
 * Documents API: invoices/receipts going through extraction and human review.
 * Backend: backend/app/modules/documents/api.py. Processing runs in the backend worker, so a new
 * document is `pending`/`processing` for a while: the queries below poll until it settles.
 */

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { transactionsKeys } from "@/features/transactions";
import { api } from "@/shared/api/client";
import type { Schema } from "@/shared/api/types";
import { toDecimalString, toMoneyInput } from "@/shared/lib/money";

import type { ExtractionField, ExtractionFormInput, ExtractionFormValues } from "./schemas";

export type DocumentItem = Schema<"DocumentResponse">;
export type Extraction = Schema<"ExtractionResponse">;
export type DocumentStatus = DocumentItem["status"];
export type FieldStatus = Schema<"FieldStatus">;
export type FieldEvidence = Schema<"FieldEvidence">;
export type PagePreview = Schema<"PagePreview">;
type DocumentPage = Schema<"DocumentListResponse">;
type ExtractionUpdate = Schema<"ExtractionUpdate">;

/** Documents shown per "page" of the list; the backend allows up to 200. */
const PAGE_SIZE = 25;
/** Statuses where the worker is still busy, so the data will change on its own. */
const WORKING: readonly DocumentStatus[] = ["pending", "processing"];
/** How often to check a document the worker is processing (OCR + model take ~30-60 s on CPU). */
const POLL_MS = 3000;

export const MONEY_FIELDS = ["subtotal", "cgst", "sgst", "igst", "cess", "total"] as const;

export const isWorking = (status: DocumentStatus) => WORKING.includes(status);

// ---------------------------------------------------------------- boundary validation

/** Money drives totals: every amount must be a plain decimal string before the UI touches it. */
const decimal = z.string().regex(/^-?\d+(\.\d{1,2})?$/);
const moneyShape = z.object(Object.fromEntries(MONEY_FIELDS.map((field) => [field, decimal.nullish()])));
const documentMoneySchema = z.object({ extraction: moneyShape.nullish() });

function checked(doc: DocumentItem): DocumentItem {
  documentMoneySchema.parse(doc);
  return doc;
}

// ---------------------------------------------------------------- requests

export type DocumentFilter = Extract<DocumentStatus, "needs_review" | "confirmed" | "failed"> | undefined;

const listDocuments = async (cursor: string | undefined, status: DocumentFilter) => {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor) params.set("cursor", cursor);
  if (status) params.set("status", status);
  const page = await api.get<DocumentPage>(`/documents?${params.toString()}`);
  page.items.forEach(checked);
  return page;
};

const documentUrl = (id: string) => `/documents/${encodeURIComponent(id)}`;

const getDocument = async (id: string) => checked(await api.get<DocumentItem>(documentUrl(id)));
const createDocument = async (fileId: string) =>
  checked(await api.post<DocumentItem>("/documents", { file_id: fileId }));
const updateExtraction = async ({ id, body }: { id: string; body: ExtractionUpdate }) =>
  checked(await api.patch<DocumentItem>(`${documentUrl(id)}/extraction`, body));
const confirmDocument = async (id: string) => checked(await api.post<DocumentItem>(`${documentUrl(id)}/confirm`));
const reprocessDocument = async (id: string) =>
  checked(await api.post<DocumentItem>(`${documentUrl(id)}/reprocess`));
const deleteDocument = (id: string) => api.delete(documentUrl(id));

// ---------------------------------------------------------------- mappers (API <-> form)

/** Extraction (or nothing yet) → the text in each review input. */
export function toFormValues(extraction: Extraction | null | undefined): ExtractionFormInput {
  return {
    document_type: extraction?.document_type === "invoice" || extraction?.document_type === "receipt" ||
      extraction?.document_type === "bill" ? extraction.document_type : "other",
    vendor_name: extraction?.vendor_name ?? "",
    vendor_gstin: extraction?.vendor_gstin ?? "",
    buyer_gstin: extraction?.buyer_gstin ?? "",
    invoice_number: extraction?.invoice_number ?? "",
    document_date: extraction?.document_date ?? "",
    place_of_supply: extraction?.place_of_supply ?? "",
    currency: extraction?.currency ?? "INR",
    subtotal: toMoneyInput(extraction?.subtotal),
    cgst: toMoneyInput(extraction?.cgst),
    sgst: toMoneyInput(extraction?.sgst),
    igst: toMoneyInput(extraction?.igst),
    cess: toMoneyInput(extraction?.cess),
    total: toMoneyInput(extraction?.total),
  };
}

const isMoneyField = (field: ExtractionField): field is (typeof MONEY_FIELDS)[number] =>
  (MONEY_FIELDS as readonly string[]).includes(field);

/**
 * Only what the user changed, in the API's shape: "" → null (clear the field), amounts → exact
 * decimal strings. Returns null when nothing changed.
 */
export function toUpdateBody(initial: ExtractionFormInput, values: ExtractionFormValues): ExtractionUpdate | null {
  const body: ExtractionUpdate = {};
  const initialValues = toComparable(initial);
  for (const field of Object.keys(values) as ExtractionField[]) {
    const next = comparable(field, values[field]);
    if (next === initialValues[field]) continue;
    if (field === "document_type") body.document_type = values.document_type;
    else (body as Record<string, string | null>)[field] = next;
  }
  return Object.keys(body).length > 0 ? body : null;
}

function comparable(field: ExtractionField, value: string): string | null {
  const trimmed = value.trim();
  if (isMoneyField(field)) return toDecimalString(trimmed);
  if (field === "vendor_gstin" || field === "buyer_gstin") return trimmed.replace(/\s/g, "").toUpperCase() || null;
  return trimmed === "" ? null : trimmed;
}

function toComparable(input: ExtractionFormInput): Record<ExtractionField, string | null> {
  const out = {} as Record<ExtractionField, string | null>;
  for (const field of Object.keys(input) as ExtractionField[]) out[field] = comparable(field, input[field]);
  return out;
}

// ---------------------------------------------------------------- keys + hooks

export const documentsKeys = {
  all: ["documents"] as const,
  lists: ["documents", "list"] as const,
  list: (status: DocumentFilter) => ["documents", "list", { status: status ?? "all" }] as const,
  detail: (id: string) => ["documents", "detail", id] as const,
};

export function useDocumentsQuery(status: DocumentFilter) {
  return useInfiniteQuery({
    queryKey: documentsKeys.list(status),
    queryFn: ({ pageParam }) => listDocuments(pageParam, status),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    // Keep rows that the worker is still processing up to date without a manual refresh.
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) => page.items.some((doc) => isWorking(doc.status))) ? POLL_MS : false,
  });
}

export function useDocumentQuery(id: string) {
  return useQuery({
    queryKey: documentsKeys.detail(id),
    queryFn: () => getDocument(id),
    // Poll while the worker reads the document; stop as soon as it's ready for review.
    refetchInterval: (query) => (query.state.data && isWorking(query.state.data.status) ? POLL_MS : false),
  });
}

/** After any change to one document: cache its new state and refresh the lists it appears in. */
function useStoreDocument() {
  const queryClient = useQueryClient();
  return (doc: DocumentItem) => {
    queryClient.setQueryData(documentsKeys.detail(doc.id), doc);
    void queryClient.invalidateQueries({ queryKey: documentsKeys.lists });
  };
}

export function useCreateDocumentMutation() {
  const store = useStoreDocument();
  return useMutation({ mutationFn: createDocument, onSuccess: store });
}

export function useUpdateExtractionMutation() {
  const store = useStoreDocument();
  return useMutation({ mutationFn: updateExtraction, onSuccess: store });
}

export function useConfirmDocumentMutation() {
  const store = useStoreDocument();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: confirmDocument,
    onSuccess: (doc) => {
      store(doc);
      // A confirmed document is posted to the ledger as an expense.
      void queryClient.invalidateQueries({ queryKey: transactionsKeys.all });
    },
  });
}

export function useReprocessDocumentMutation() {
  const store = useStoreDocument();
  return useMutation({ mutationFn: reprocessDocument, onSuccess: store });
}

export function useDeleteDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteDocument,
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: documentsKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: documentsKeys.lists });
    },
  });
}
