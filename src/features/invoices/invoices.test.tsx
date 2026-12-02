import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { Schema } from "@/shared/api/types";
import { invoicePath, PATHS } from "@/shared/config/paths";
import { todayIsoDate } from "@/shared/lib/date";
import { workspaceHandlers } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { API, apiError, server } from "@/test/server";

import type { Invoice, InvoiceSummary } from "./api";
import { toFormValues, toInvoiceBody } from "./api";
import { InvoicePage } from "./pages/InvoicePage";
import { InvoicesPage } from "./pages/InvoicesPage";
import { NewInvoicePage } from "./pages/NewInvoicePage";
import { invoiceFormSchema, isTaxRate } from "./schemas";

const NOW = "2026-12-01T10:00:00Z";

const client = { id: "cl-1", name: "Acme Pvt Ltd", email: "ap@acme.in", billing_address: "MG Road, Bengaluru" };

const invoice = (overrides: Partial<Invoice> = {}): Invoice => ({
  id: "inv-1",
  invoice_number: "INV-0001",
  status: "draft",
  client,
  issue_date: "2026-12-01",
  due_date: "2026-12-15",
  currency: "INR",
  subtotal: "3999.99",
  tax_total: "720.00",
  total: "4719.99",
  sent_at: null,
  paid_on: null,
  created_at: NOW,
  updated_at: NOW,
  tax_rate: "18.00",
  paid_at: null,
  voided_at: null,
  created_by: "u-owner",
  line_items: [
    { id: "li-1", position: 1, description: "Logo design", quantity: "2.000", unit_price: "1500.00", amount: "3000.00" },
    { id: "li-2", position: 2, description: "Revisions", quantity: "1.000", unit_price: "999.99", amount: "999.99" },
  ],
  status_history: [{ from_status: null, to_status: "draft", changed_by: "u-owner", changed_at: NOW }],
  payment_transaction_id: null,
  ...overrides,
});

const summary = (overrides: Partial<InvoiceSummary> = {}): InvoiceSummary => {
  const { id, invoice_number, status, issue_date, due_date, currency, subtotal, tax_total, total, sent_at, paid_on, created_at, updated_at } =
    invoice(overrides);
  return { id, invoice_number, status, client, issue_date, due_date, currency, subtotal, tax_total, total, sent_at, paid_on, created_at, updated_at };
};

const clientOption: Schema<"ClientResponse"> = { ...client, created_at: NOW, updated_at: NOW };

function renderInvoice(id = "inv-1") {
  return renderWithProviders(
    <Routes>
      <Route path={PATHS.invoice} element={<InvoicePage />} />
      <Route path={PATHS.invoices} element={<p>All invoices</p>} />
    </Routes>,
    { route: invoicePath(id) },
  );
}

// ---------------------------------------------------------------- list

describe("InvoicesPage", () => {
  it("lists invoices with client, number, server total and status", async () => {
    server.use(http.get(`${API}/invoices`, () => HttpResponse.json({ items: [summary({ status: "overdue" })], next_cursor: null })));
    renderWithProviders(<InvoicesPage />);

    const row = within(await screen.findByRole("list", { name: "Invoices" })).getByRole("listitem");
    expect(row).toHaveTextContent("Acme Pvt Ltd");
    expect(row).toHaveTextContent("INV-0001");
    expect(row).toHaveTextContent("₹4,719.99");
    expect(row).toHaveTextContent("Overdue");
    expect(within(row).getByRole("link")).toHaveAttribute("href", invoicePath("inv-1"));
  });

  it("shows loading, then an empty state that offers a new invoice", async () => {
    server.use(http.get(`${API}/invoices`, () => HttpResponse.json({ items: [], next_cursor: null })));
    renderWithProviders(
      <Routes>
        <Route path={PATHS.invoices} element={<InvoicesPage />} />
        <Route path={PATHS.newInvoice} element={<p>New invoice form</p>} />
      </Routes>,
      { route: PATHS.invoices },
    );
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByText("No invoices yet")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "New invoice" })[1] as HTMLElement);
    expect(await screen.findByText("New invoice form")).toBeInTheDocument();
  });

  it("shows the backend message and retries", async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/invoices`, () => {
        calls += 1;
        return calls === 1 ? apiError(500, "Database is busy") : HttpResponse.json({ items: [summary()], next_cursor: null });
      }),
    );
    renderWithProviders(<InvoicesPage />);
    expect(await screen.findByText("Database is busy")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("INV-0001")).toBeInTheDocument();
  });

  it("filters by status through the URL", async () => {
    const seen: (string | null)[] = [];
    server.use(
      http.get(`${API}/invoices`, ({ request }) => {
        seen.push(new URL(request.url).searchParams.get("status"));
        return HttpResponse.json({ items: [], next_cursor: null });
      }),
    );
    renderWithProviders(<InvoicesPage />, { route: "/?status=paid" });
    expect(await screen.findByText("No paid invoices")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Draft" }));
    await waitFor(() => { expect(seen).toContain("draft"); });
    expect(seen[0]).toBe("paid");
  });
});

// ---------------------------------------------------------------- form

describe("invoice form", () => {
  const renderNew = () => {
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/clients`, () => HttpResponse.json({ items: [clientOption], next_cursor: null })),
    );
    return renderWithProviders(
      <Routes>
        <Route path={PATHS.newInvoice} element={<NewInvoicePage />} />
        <Route path={PATHS.invoice} element={<p>Invoice page</p>} />
      </Routes>,
      { route: PATHS.newInvoice },
    );
  };

  it("validates before sending anything", async () => {
    renderNew();
    await screen.findByRole("option", { name: "Acme Pvt Ltd" });
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));

    expect(screen.getByText("Choose a client.")).toBeInTheDocument();
    expect(screen.getByText("Describe the work.")).toBeInTheDocument();
    expect(screen.getByText("Enter a price like 1500.00.")).toBeInTheDocument();
  });

  it("clears an error as soon as its field is fixed", async () => {
    renderNew();
    await screen.findByRole("option", { name: "Acme Pvt Ltd" });
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));
    expect(screen.getByText("Choose a client.")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Client"), "cl-1");
    await userEvent.type(screen.getByLabelText("Line 1 description"), "Audit");

    expect(screen.queryByText("Choose a client.")).not.toBeInTheDocument();
    expect(screen.queryByText("Describe the work.")).not.toBeInTheDocument();
  });

  it("creates a draft with exact decimal strings and opens it", async () => {
    let body: unknown;
    renderNew();
    server.use(
      http.post(`${API}/invoices`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(invoice(), { status: 201 });
      }),
    );
    await screen.findByRole("option", { name: "Acme Pvt Ltd" });
    await userEvent.selectOptions(screen.getByLabelText("Client"), "cl-1");
    await userEvent.clear(screen.getByLabelText("Tax rate (%)"));
    await userEvent.type(screen.getByLabelText("Tax rate (%)"), "18");
    await userEvent.type(screen.getByLabelText("Line 1 description"), "Logo design");
    await userEvent.clear(screen.getByLabelText("Line 1 quantity"));
    await userEvent.type(screen.getByLabelText("Line 1 quantity"), "2");
    await userEvent.type(screen.getByLabelText("Line 1 unit price"), "₹1,500");
    await userEvent.click(screen.getByRole("button", { name: "Add line" }));
    await userEvent.type(screen.getByLabelText("Line 2 description"), "Revisions");
    await userEvent.type(screen.getByLabelText("Line 2 unit price"), "999.99");
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));

    expect(await screen.findByText("Invoice page")).toBeInTheDocument();
    expect(body).toEqual({
      client_id: "cl-1",
      issue_date: todayIsoDate(),
      due_date: null,
      currency: "INR",
      tax_rate: "18",
      line_items: [
        { description: "Logo design", quantity: "2", unit_price: "1500.00" },
        { description: "Revisions", quantity: "1", unit_price: "999.99" },
      ],
    });
  });

  it("maps a 422 from the server onto the field", async () => {
    renderNew();
    server.use(
      http.post(`${API}/invoices`, () =>
        apiError(422, "Validation error", {
          errors: [{ field: "body -> tax_rate", message: "Input should be less than or equal to 100", type: "less_than_equal" }],
        }),
      ),
    );
    await screen.findByRole("option", { name: "Acme Pvt Ltd" });
    await userEvent.selectOptions(screen.getByLabelText("Client"), "cl-1");
    await userEvent.type(screen.getByLabelText("Line 1 description"), "Audit");
    await userEvent.type(screen.getByLabelText("Line 1 unit price"), "500");
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));

    expect(await screen.findByText("Input should be less than or equal to 100")).toBeInTheDocument();
  });

  it("schema rules match the backend limits", () => {
    const valid = {
      client_id: "cl-1", issue_date: "2026-12-10", due_date: "", currency: "inr", tax_rate: "18",
      line_items: [{ description: "x", quantity: "1", unit_price: "1" }],
    };
    expect(invoiceFormSchema.safeParse(valid).success).toBe(true);
    const bad = (patch: object) => invoiceFormSchema.safeParse({ ...valid, ...patch }).success;
    expect(bad({ due_date: "2026-12-01" })).toBe(false);
    expect(bad({ line_items: [] })).toBe(false);
    expect(bad({ line_items: [{ description: "x", quantity: "0", unit_price: "1" }] })).toBe(false);
    expect(bad({ line_items: [{ description: "x", quantity: "1.2345", unit_price: "1" }] })).toBe(false);
    expect(bad({ line_items: [{ description: "x", quantity: "1", unit_price: "1.001" }] })).toBe(false);
    expect(bad({ currency: "rupees" })).toBe(false);
    expect(isTaxRate("100")).toBe(true);
    expect(isTaxRate("12.5")).toBe(true);
    expect(isTaxRate("100.01")).toBe(false);
    expect(isTaxRate("-1")).toBe(false);
  });

  it("round-trips a draft through the form mappers", () => {
    const values = toFormValues(invoice());
    expect(values.line_items[0]).toEqual({ description: "Logo design", quantity: "2", unit_price: "1500.00" });
    const parsed = invoiceFormSchema.parse(values);
    expect(toInvoiceBody(parsed).due_date).toBe("2026-12-15");
  });
});

// ---------------------------------------------------------------- detail + actions

describe("InvoicePage", () => {
  it("shows the server's totals, lines and history", async () => {
    server.use(...workspaceHandlers(), http.get(`${API}/invoices/inv-1`, () => HttpResponse.json(invoice())));
    renderInvoice();

    expect(await screen.findByRole("heading", { name: "INV-0001" })).toBeInTheDocument();
    const lines = screen.getByRole("table");
    expect(within(lines).getAllByRole("row")[1]).toHaveTextContent("Logo design2₹1,500.00₹3,000.00");
    expect(screen.getByText("Tax (18%)")).toBeInTheDocument();
    expect(screen.getByText("₹4,719.99")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Status history" })).getByText("Draft")).toBeInTheDocument();
  });

  it("marks a draft as sent", async () => {
    let current = invoice();
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/invoices/inv-1`, () => HttpResponse.json(current)),
      http.post(`${API}/invoices/inv-1/send`, () => {
        current = invoice({ status: "sent", sent_at: NOW });
        return HttpResponse.json(current);
      }),
    );
    renderInvoice();
    await userEvent.click(await screen.findByRole("button", { name: "Mark as sent" }));

    expect(await screen.findByRole("button", { name: "Mark as paid" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("records a payment on the chosen date", async () => {
    let body: unknown;
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/invoices/inv-1`, () => HttpResponse.json(invoice({ status: "sent" }))),
      http.post(`${API}/invoices/inv-1/mark-paid`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(invoice({ status: "paid", paid_on: "2026-12-02", payment_transaction_id: "tx-1" }));
      }),
    );
    renderInvoice();
    await userEvent.click(await screen.findByRole("button", { name: "Mark as paid" }));
    const dialog = screen.getByRole("dialog", { name: "Mark as paid" });
    const date = within(dialog).getByLabelText("Payment received on");
    await userEvent.clear(date);
    await userEvent.type(date, "2026-12-02");
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark paid" }));

    expect(await screen.findByRole("link", { name: "See the payment in your ledger" })).toBeInTheDocument();
    expect(body).toEqual({ paid_on: "2026-12-02" });
  });

  it("won't record a payment dated before the invoice", async () => {
    server.use(...workspaceHandlers(), http.get(`${API}/invoices/inv-1`, () => HttpResponse.json(invoice({ status: "sent" }))));
    renderInvoice();
    await userEvent.click(await screen.findByRole("button", { name: "Mark as paid" }));
    const dialog = screen.getByRole("dialog", { name: "Mark as paid" });
    const date = within(dialog).getByLabelText("Payment received on");
    await userEvent.clear(date);
    await userEvent.type(date, "2026-11-30");
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark paid" }));
    expect(within(dialog).getByText("The payment date can't be before the issue date.")).toBeInTheDocument();
  });

  it("warns that voiding a paid invoice reverses the income", async () => {
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/invoices/inv-1`, () => HttpResponse.json(invoice({ status: "paid", paid_on: "2026-12-02" }))),
      http.post(`${API}/invoices/inv-1/void`, () => HttpResponse.json(invoice({ status: "void", voided_at: NOW }))),
    );
    renderInvoice();
    await userEvent.click(await screen.findByRole("button", { name: "Void" }));
    const dialog = screen.getByRole("dialog", { name: "Void INV-0001" });
    expect(dialog).toHaveTextContent("reversing entry of -₹4,719.99");
    await userEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
    expect(await screen.findByText("Void", { selector: "span" })).toBeInTheDocument();
  });

  it("hides Void from members", async () => {
    server.use(...workspaceHandlers({ role: "member" }), http.get(`${API}/invoices/inv-1`, () => HttpResponse.json(invoice({ status: "sent" }))));
    renderInvoice();
    expect(await screen.findByRole("button", { name: "Mark as paid" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Void" })).not.toBeInTheDocument();
  });

  it("shows not found for another workspace's invoice", async () => {
    server.use(...workspaceHandlers(), http.get(`${API}/invoices/inv-x`, () => apiError(404, "Invoice not found")));
    renderInvoice("inv-x");
    expect(await screen.findByText("Invoice not found")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to invoices" }));
    expect(await screen.findByText("All invoices")).toBeInTheDocument();
  });

  it("rejects a response whose totals aren't plain decimals", async () => {
    server.use(...workspaceHandlers(), http.get(`${API}/invoices/inv-1`, () => HttpResponse.json({ ...invoice(), total: 4719.99 })));
    renderInvoice();
    expect(await screen.findByText("The invoice couldn't be loaded")).toBeInTheDocument();
  });
});
