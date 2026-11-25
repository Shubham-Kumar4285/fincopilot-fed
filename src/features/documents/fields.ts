/** How the review form lays out the extracted fields. */
import type { ExtractionField } from "./schemas";

export type FieldKind = "text" | "gstin" | "date" | "money" | "currency";

export interface FieldMeta {
  name: ExtractionField;
  label: string;
  kind: FieldKind;
  placeholder?: string;
}

export const FIELD_SECTIONS: readonly { title: string; fields: readonly FieldMeta[] }[] = [
  {
    title: "Seller and buyer",
    fields: [
      { name: "vendor_name", label: "Vendor name", kind: "text" },
      { name: "vendor_gstin", label: "Vendor GSTIN", kind: "gstin", placeholder: "27ABCDE1234F1Z5" },
      { name: "buyer_gstin", label: "Buyer GSTIN", kind: "gstin", placeholder: "Not on the document" },
    ],
  },
  {
    title: "Document",
    fields: [
      { name: "invoice_number", label: "Invoice / bill number", kind: "text" },
      { name: "document_date", label: "Document date", kind: "date" },
      { name: "place_of_supply", label: "Place of supply", kind: "text" },
      { name: "currency", label: "Currency", kind: "currency" },
    ],
  },
  {
    title: "Amounts",
    fields: [
      { name: "subtotal", label: "Taxable value", kind: "money" },
      { name: "cgst", label: "CGST", kind: "money" },
      { name: "sgst", label: "SGST", kind: "money" },
      { name: "igst", label: "IGST", kind: "money" },
      { name: "cess", label: "Cess", kind: "money" },
      { name: "total", label: "Total", kind: "money" },
    ],
  },
];

export const FIELD_LABELS: Record<string, string> = Object.fromEntries(
  FIELD_SECTIONS.flatMap((section) => section.fields.map((field) => [field.name, field.label])),
);

export const DOCUMENT_TYPE_OPTIONS = [
  { value: "invoice", label: "Invoice" },
  { value: "bill", label: "Bill" },
  { value: "receipt", label: "Receipt" },
  { value: "other", label: "Other" },
] as const;
