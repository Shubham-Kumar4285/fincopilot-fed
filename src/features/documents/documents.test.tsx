import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { Schema } from "@/shared/api/types";
import { documentPath, PATHS } from "@/shared/config/paths";
import { renderWithProviders } from "@/test/render";
import { API, apiError, server } from "@/test/server";

import type { DocumentItem, Extraction } from "./api";
import { toFormValues, toUpdateBody } from "./api";
import { maskGstin } from "./format";
import { DocumentReviewPage } from "./pages/DocumentReviewPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { extractionFormSchema } from "./schemas";

const NOW = "2026-11-25T10:00:00Z";
const STORAGE = "http://storage.test/fincopilot-dev";

const storedFile = (overrides: Partial<Schema<"FileResponse">> = {}): Schema<"FileResponse"> => ({
  id: "file-1",
  filename: "bill.pdf",
  content_type: "application/pdf",
  size_bytes: 8,
  purpose: "document",
  status: "uploaded",
  rejection_reason: null,
  uploaded_by: "u-owner",
  created_at: NOW,
  uploaded_at: NOW,
  ...overrides,
});

const check = (status: Schema<"FieldStatus">["status"], reasons: string[] = [], source: string | null = "model") => ({
  status,
  reasons,
  source,
});

const extraction = (overrides: Partial<Extraction> = {}): Extraction => ({
  id: "ext-1",
  source: "ai",
  provider: "ollama",
  model: "qwen3:4b-instruct",
  created_at: NOW,
  created_by: null,
  document_type: "invoice",
  vendor_name: "Saffron Foods",
  vendor_gstin: "27AAPFU0939F1ZV",
  buyer_gstin: null,
  invoice_number: "SFD/1450",
  document_date: "2026-11-08",
  place_of_supply: null,
  currency: "INR",
  subtotal: "1000.00",
  cgst: "90.00",
  sgst: "90.00",
  igst: null,
  cess: null,
  total: "1180.00",
  line_items: null,
  field_status: {
    vendor_name: check("verified"),
    vendor_gstin: check("verified", [], "rules"),
    document_date: check("verified"),
    total: check("warning", ["the document also shows 1108.00"]),
  },
  field_evidence: { total: { text: "Grand Total 1,180.00", page: 0, bbox: [0.6, 0.8, 0.9, 0.84] } },
  warnings: [],
  text_source: "ocr",
  ocr_confidence: "0.9900",
  has_einvoice_qr: false,
  ...overrides,
});

const doc = (overrides: Partial<DocumentItem> = {}): DocumentItem => ({
  id: "doc-1",
  status: "needs_review",
  failure_code: null,
  failure_detail: null,
  file: storedFile(),
  created_by: "u-owner",
  created_at: NOW,
  confirmed_by: null,
  confirmed_at: null,
  needs_attention: 1,
  extraction: extraction(),
  pages: [{ page: 0, url: `${STORAGE}/p0.jpg?sig=1`, width: 800, height: 1131, expires_at: NOW }],
  ...overrides,
});

const listOf = (items: DocumentItem[], next_cursor: string | null = null) => HttpResponse.json({ items, next_cursor });

// ---------------------------------------------------------------- list

describe("DocumentsPage list", () => {
  it("shows documents with vendor, formatted total and what needs checking", async () => {
    server.use(http.get(`${API}/documents`, () => listOf([doc(), doc({ id: "doc-2", status: "processing", extraction: null })])));
    renderWithProviders(<DocumentsPage />);

    const rows = within(await screen.findByRole("list", { name: "Documents" })).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Saffron Foods");
    expect(rows[0]).toHaveTextContent("₹1,180.00");
    expect(rows[0]).toHaveTextContent("8 Nov 2026");
    expect(rows[0]).toHaveTextContent("1 to check");
    expect(within(rows[0] as HTMLElement).getByRole("link")).toHaveAttribute("href", documentPath("doc-1"));
    expect(rows[1]).toHaveTextContent("Reading…");
  });

  it("shows a loading state, then an empty state", async () => {
    server.use(http.get(`${API}/documents`, () => listOf([])));
    renderWithProviders(<DocumentsPage />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByText("No documents yet")).toBeInTheDocument();
  });

  it("shows the backend message and retries", async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/documents`, () => {
        calls += 1;
        return calls === 1 ? apiError(500, "Something went wrong") : listOf([doc()]);
      }),
    );
    renderWithProviders(<DocumentsPage />);
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Saffron Foods")).toBeInTheDocument();
  });

  it("filters by status through the URL", async () => {
    const statuses: (string | null)[] = [];
    server.use(
      http.get(`${API}/documents`, ({ request }) => {
        statuses.push(new URL(request.url).searchParams.get("status"));
        return listOf([]);
      }),
    );
    renderWithProviders(<DocumentsPage />);
    await screen.findByText("No documents yet");
    await userEvent.click(screen.getByRole("button", { name: "Needs review" }));
    expect(await screen.findByText("Nothing to review")).toBeInTheDocument();
    expect(statuses).toEqual([null, "needs_review"]);
  });
});

// ---------------------------------------------------------------- upload

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST" };

function uploadHandlers({ confirm }: { confirm?: () => Response } = {}) {
  const calls: string[] = [];
  server.use(
    http.get(`${API}/documents`, () => listOf([])),
    http.post(`${API}/files/upload-url`, async ({ request }) => {
      calls.push(`upload-url ${JSON.stringify(await request.json())}`);
      return HttpResponse.json(
        {
          file: storedFile({ status: "pending_upload", uploaded_at: null }),
          upload: { url: STORAGE, fields: { key: "org/o/abc", "Content-Type": "application/pdf" }, expires_at: NOW },
        },
        { status: 201 },
      );
    }),
    http.options(STORAGE, () => new HttpResponse(null, { status: 204, headers: CORS })),
    http.post(STORAGE, () => {
      calls.push("storage");
      return new HttpResponse(null, { status: 204, headers: CORS });
    }),
    http.post(`${API}/files/file-1/confirm`, () => {
      calls.push("confirm");
      return confirm ? confirm() : HttpResponse.json(storedFile());
    }),
    http.post(`${API}/documents`, () => {
      calls.push("create document");
      return HttpResponse.json(doc({ status: "pending", extraction: null, pages: [] }), { status: 202 });
    }),
  );
  return calls;
}

describe("DocumentsPage upload", () => {
  const pdf = () => new File(["%PDF-1.7"], "bill.pdf", { type: "application/pdf" });

  it("uploads straight to storage, confirms and queues the document", async () => {
    const calls = uploadHandlers();
    renderWithProviders(<DocumentsPage />);

    await userEvent.upload(screen.getByLabelText("Choose files to upload"), pdf());

    expect(await screen.findByText("Added. Reading it now")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("href", documentPath("doc-1"));
    expect(calls).toEqual([
      'upload-url {"filename":"bill.pdf","content_type":"application/pdf","size_bytes":8,"purpose":"document"}',
      "storage",
      "confirm",
      "create document",
    ]);
  });

  it("refuses unsupported files before any upload", async () => {
    const calls = uploadHandlers();
    renderWithProviders(<DocumentsPage />);
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(screen.getByLabelText("Choose files to upload"), new File(["hi"], "notes.txt", { type: "text/plain" }));

    expect(await screen.findByText("Upload a PDF, JPG, PNG or WebP file.")).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("shows why the server rejected the file", async () => {
    uploadHandlers({
      confirm: () => apiError(422, "The uploaded file was rejected", { code: "file_rejected", reason: "type_mismatch" }),
    });
    renderWithProviders(<DocumentsPage />);

    await userEvent.upload(screen.getByLabelText("Choose files to upload"), pdf());

    expect(await screen.findByText("The uploaded file was rejected")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------- review

function renderReview(id = "doc-1") {
  return renderWithProviders(
    <Routes>
      <Route path={PATHS.document} element={<DocumentReviewPage />} />
      <Route path={PATHS.documents} element={<p>All documents</p>} />
    </Routes>,
    { route: documentPath(id) },
  );
}

const serveDocument = (value: DocumentItem) => http.get(`${API}/documents/doc-1`, () => HttpResponse.json(value));

describe("maskGstin", () => {
  it("hides the whole PAN inside a GSTIN", () => {
    expect(maskGstin("27AAPFU0939F1ZV")).toBe("27••••••••••1ZV");
    expect(maskGstin(null)).toBe("—");
    expect(maskGstin("ABC")).toBe("•••");
  });
});

describe("DocumentReviewPage", () => {
  it("shows the page with highlight boxes and every field with its check", async () => {
    server.use(serveDocument(doc()));
    renderReview();

    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByLabelText("Vendor name")).toHaveValue("Saffron Foods");
    expect(screen.getByLabelText("Vendor GSTIN")).toHaveValue("27AAPFU0939F1ZV");
    expect(screen.getByLabelText("Total")).toHaveValue("1180.00");
    expect(screen.getByText(/the document also shows 1108.00/)).toBeInTheDocument();
    expect(screen.getByText(/Read from the document text/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Page 1 of bill.pdf" })).toHaveAttribute("width", "800");
    expect(screen.getByRole("button", { name: "Show Total" })).toBeInTheDocument();
  });

  it("clicking a box on the page jumps to its field", async () => {
    server.use(serveDocument(doc()));
    renderReview();
    await userEvent.click(await screen.findByRole("button", { name: "Show Total" }));
    expect(screen.getByLabelText("Total")).toHaveFocus();
  });

  it("saves only the fields that changed, as exact decimal strings", async () => {
    let body: unknown;
    server.use(
      serveDocument(doc()),
      http.patch(`${API}/documents/doc-1/extraction`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(doc({ extraction: extraction({ id: "ext-2", source: "manual", total: "1200.50" }) }));
      }),
      http.get(`${API}/documents`, () => listOf([])),
    );
    renderReview();
    const total = await screen.findByLabelText("Total");

    await userEvent.clear(total);
    await userEvent.type(total, "₹1,200.5");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Changes saved")).toBeInTheDocument();
    expect(body).toEqual({ total: "1200.50" });
    expect(screen.getByLabelText("Total")).toHaveValue("1200.50");
  });

  it("validates before sending and shows server field errors", async () => {
    server.use(
      serveDocument(doc()),
      http.patch(`${API}/documents/doc-1/extraction`, () =>
        apiError(422, "Validation error", {
          errors: [{ field: "body -> invoice_number", message: "Invoice number is too long", type: "string_too_long" }],
        }),
      ),
    );
    renderReview();
    const gstin = await screen.findByLabelText("Vendor GSTIN");

    await userEvent.clear(gstin);
    await userEvent.type(gstin, "123");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Enter a valid 15-character GSTIN.")).toBeInTheDocument();

    await userEvent.clear(gstin);
    await userEvent.type(gstin, "27AAPFU0939F1ZV");
    await userEvent.type(screen.getByLabelText("Invoice / bill number"), "-2");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Invoice number is too long")).toBeInTheDocument();
  });

  it("confirms, then shows the figures locked with the GSTIN masked", async () => {
    server.use(
      serveDocument(doc()),
      http.post(`${API}/documents/doc-1/confirm`, () =>
        HttpResponse.json(doc({ status: "confirmed", confirmed_at: NOW, confirmed_by: "u-owner", needs_attention: 0 })),
      ),
      http.get(`${API}/documents`, () => listOf([])),
    );
    renderReview();

    await userEvent.click(await screen.findByRole("button", { name: "Confirm document" }));

    expect(await screen.findByText(/These figures are locked/)).toBeInTheDocument();
    expect(screen.getByLabelText("Vendor GSTIN")).toHaveValue("27••••••••••1ZV");
    expect(screen.getByLabelText("Total")).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Confirm document" })).not.toBeInTheDocument();
  });

  it("points at required fields when confirming an incomplete document", async () => {
    server.use(
      serveDocument(doc({ extraction: extraction({ total: null, field_status: { total: check("missing") } }) })),
      http.post(`${API}/documents/doc-1/confirm`, () =>
        apiError(422, "Fill in the required fields before confirming", { code: "document_incomplete", missing: ["total"] }),
      ),
    );
    renderReview();

    await userEvent.click(await screen.findByRole("button", { name: "Confirm document" }));

    expect(await screen.findByText("Required to confirm.")).toBeInTheDocument();
    expect(screen.getByText("Fill in the required fields before confirming")).toBeInTheDocument();
  });

  it("shows progress while the worker is reading the document", async () => {
    server.use(serveDocument(doc({ status: "processing", extraction: null, pages: [] })));
    renderReview();
    expect(await screen.findByText("Reading your document")).toBeInTheDocument();
  });

  it("explains a failure and can read the document again", async () => {
    server.use(
      serveDocument(doc({ status: "failed", failure_code: "unreadable_file", failure_detail: "The file could not be read", extraction: null, pages: [] })),
      http.post(`${API}/documents/doc-1/reprocess`, () => HttpResponse.json(doc({ status: "pending", extraction: null }), { status: 202 })),
      http.get(`${API}/documents`, () => listOf([])),
    );
    renderReview();

    expect(await screen.findByText("FinCopilot couldn't read this document")).toBeInTheDocument();
    expect(screen.getByText("The file could not be read")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Read again" }));
    expect(await screen.findByText("Waiting to be read")).toBeInTheDocument();
  });

  it("deletes after confirmation in a dialog", async () => {
    server.use(
      serveDocument(doc()),
      http.delete(`${API}/documents/doc-1`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${API}/documents`, () => listOf([])),
    );
    renderReview();

    await userEvent.click(await screen.findByRole("button", { name: "Delete document" }));
    const dialog = screen.getByRole("dialog", { name: "Delete document" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("All documents")).toBeInTheDocument();
  });

  it("says so when the document doesn't exist", async () => {
    server.use(http.get(`${API}/documents/doc-1`, () => apiError(404, "Document not found")));
    renderReview();
    expect(await screen.findByText("Document not found")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to documents" }));
    await waitFor(() => {
      expect(screen.getByText("All documents")).toBeInTheDocument();
    });
  });
});

describe("review form mapping", () => {
  const initial = toFormValues(extraction());
  const submit = (changes: Partial<typeof initial>) => toUpdateBody(initial, extractionFormSchema.parse({ ...initial, ...changes }));

  it("sends nothing when nothing changed, even if spacing or case differ", () => {
    expect(submit({})).toBeNull();
    expect(submit({ vendor_gstin: " 27aapfu0939f1zv ", total: "1,180.00" })).toBeNull();
  });

  it("sends cleared fields as null and amounts as exact decimals", () => {
    expect(submit({ invoice_number: "", cgst: "95", sgst: "95.5" })).toEqual({ invoice_number: null, cgst: "95.00", sgst: "95.50" });
  });

  it("rejects values the backend would reject", () => {
    const result = extractionFormSchema.safeParse({ ...initial, total: "-5", document_date: "2026-02-30", currency: "rupees" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(["document_date", "currency", "total"]);
  });
});
