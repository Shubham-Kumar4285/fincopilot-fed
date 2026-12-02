import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { invoicePath } from "@/shared/config/paths";
import { workspaceHandlers } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { API, apiError, server } from "@/test/server";

import type { LedgerEntry } from "./api";
import { canReverse, toEntryBody } from "./api";
import { TransactionsPage } from "./pages/TransactionsPage";
import { entryFormSchema } from "./schemas";

const NOW = "2026-12-02T10:00:00Z";

const entry = (overrides: Partial<LedgerEntry> = {}): LedgerEntry => ({
  id: "tx-1",
  type: "expense",
  amount: "1250.50",
  currency: "INR",
  occurred_on: "2026-12-01",
  description: "Co-working day pass",
  source_type: "manual",
  source_id: null,
  client_id: null,
  status: "posted",
  reverses_id: null,
  voided_at: null,
  posted_at: NOW,
  created_by: "u-owner",
  ...overrides,
});

const page = (items: LedgerEntry[]) => HttpResponse.json({ items, next_cursor: null });

describe("TransactionsPage list", () => {
  it("shows entries with source links, reversals and voided originals", async () => {
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/transactions`, () =>
        page([
          entry({ id: "tx-3", amount: "-1250.50", reverses_id: "tx-2", description: "Reversal of Taxi" }),
          entry({ id: "tx-2", status: "voided", description: "Taxi", voided_at: NOW }),
          entry({ id: "tx-1", type: "income", amount: "4719.99", source_type: "invoice", source_id: "inv-1", description: "Invoice INV-0001" }),
        ]),
      ),
    );
    renderWithProviders(<TransactionsPage />);

    const rows = within(await screen.findByRole("list", { name: "Ledger entries" })).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Reversal");
    expect(rows[0]).toHaveTextContent("-₹1,250.50");
    expect(rows[1]).toHaveTextContent("Taxi (voided)");
    expect(rows[2]).toHaveTextContent("Income");
    expect(within(rows[2] as HTMLElement).getByRole("link", { name: "Invoice" })).toHaveAttribute("href", invoicePath("inv-1"));
    // Only a posted, non-reversal, non-invoice entry can be reversed here.
    expect(screen.queryAllByRole("button", { name: /^Reverse/ })).toHaveLength(0);
  });

  it("lets an owner reverse a manual entry", async () => {
    let reversed = false;
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/transactions`, () => page(reversed ? [entry({ status: "voided" })] : [entry()])),
      http.post(`${API}/transactions/tx-1/reverse`, () => {
        reversed = true;
        return HttpResponse.json(entry({ id: "tx-2", amount: "-1250.50", reverses_id: "tx-1" }), { status: 201 });
      }),
    );
    renderWithProviders(<TransactionsPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Reverse Co-working day pass" }));
    const dialog = screen.getByRole("dialog", { name: "Reverse this entry" });
    expect(dialog).toHaveTextContent("-₹1,250.50");
    await userEvent.click(within(dialog).getByRole("button", { name: "Reverse entry" }));
    expect(await screen.findByText("(voided)")).toBeInTheDocument();
  });

  it("hides reversing from members", async () => {
    server.use(...workspaceHandlers({ role: "member" }), http.get(`${API}/transactions`, () => page([entry()])));
    renderWithProviders(<TransactionsPage />);
    expect(await screen.findByText("Co-working day pass")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Reverse/ })).not.toBeInTheDocument();
  });

  it("shows loading, then an empty ledger with an add action", async () => {
    server.use(...workspaceHandlers(), http.get(`${API}/transactions`, () => page([])));
    renderWithProviders(<TransactionsPage />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByText("Your ledger is empty")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Add entry" })[1] as HTMLElement);
    expect(screen.getByRole("dialog", { name: "Add a ledger entry" })).toBeInTheDocument();
  });

  it("shows the backend message and retries", async () => {
    let calls = 0;
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/transactions`, () => {
        calls += 1;
        return calls === 1 ? apiError(503, "Ledger is unavailable") : page([entry()]);
      }),
    );
    renderWithProviders(<TransactionsPage />);
    expect(await screen.findByText("Ledger is unavailable")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Co-working day pass")).toBeInTheDocument();
  });

  it("filters by type through the URL", async () => {
    const seen: (string | null)[] = [];
    server.use(
      ...workspaceHandlers(),
      http.get(`${API}/transactions`, ({ request }) => {
        seen.push(new URL(request.url).searchParams.get("type"));
        return page([]);
      }),
    );
    renderWithProviders(<TransactionsPage />);
    await screen.findByText("Your ledger is empty");
    await userEvent.click(screen.getByRole("button", { name: "Income" }));
    expect(await screen.findByText("No income yet")).toBeInTheDocument();
    expect(seen).toEqual([null, "income"]);
  });
});

describe("Add entry", () => {
  const open = async () => {
    server.use(...workspaceHandlers(), http.get(`${API}/transactions`, () => page([])));
    renderWithProviders(<TransactionsPage />);
    await screen.findByText("Your ledger is empty");
    await userEvent.click(screen.getAllByRole("button", { name: "Add entry" })[0] as HTMLElement);
    return screen.getByRole("dialog", { name: "Add a ledger entry" });
  };

  it("validates the amount", async () => {
    const dialog = await open();
    await userEvent.click(within(dialog).getByRole("button", { name: "Add entry" }));
    expect(within(dialog).getByText("Enter an amount like 1250.50.")).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText("Amount"), "0");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add entry" }));
    expect(within(dialog).getByText("The amount must be above 0.")).toBeInTheDocument();
  });

  it("posts exact decimals and reuses one Idempotency-Key when retried", async () => {
    const requests: { key: string | null; body: unknown }[] = [];
    const dialog = await open();
    server.use(
      http.post(`${API}/transactions`, async ({ request }) => {
        requests.push({ key: request.headers.get("Idempotency-Key"), body: await request.json() });
        return requests.length === 1 ? HttpResponse.error() : HttpResponse.json(entry(), { status: 201 });
      }),
    );
    await userEvent.type(within(dialog).getByLabelText("Amount"), "₹1,250.5");
    await userEvent.type(within(dialog).getByLabelText("Description (optional)"), "Co-working day pass");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add entry" }));
    expect(await within(dialog).findByText(/Can't reach the server/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Add entry" }));

    await waitFor(() => { expect(requests).toHaveLength(2); });
    expect(requests[0]?.key).toBeTruthy();
    expect(requests[1]?.key).toBe(requests[0]?.key);
    expect(requests[0]?.body).toMatchObject({ type: "expense", amount: "1250.50", description: "Co-working day pass" });
  });

  it("maps a 422 onto the date field", async () => {
    const dialog = await open();
    server.use(
      http.post(`${API}/transactions`, () =>
        apiError(422, "A ledger entry can't be dated in the future", {
          errors: [{ field: "body -> occurred_on", message: "A ledger entry can't be dated in the future", type: "value_error" }],
        }),
      ),
    );
    await userEvent.type(within(dialog).getByLabelText("Amount"), "10");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add entry" }));
    expect(await within(dialog).findByText("A ledger entry can't be dated in the future")).toBeInTheDocument();
  });
});

describe("ledger rules", () => {
  it("canReverse mirrors the server", () => {
    expect(canReverse(entry())).toBe(true);
    expect(canReverse(entry({ source_type: "document", source_id: "doc-1" }))).toBe(true);
    expect(canReverse(entry({ status: "voided" }))).toBe(false);
    expect(canReverse(entry({ reverses_id: "tx-0", amount: "-1.00" }))).toBe(false);
    expect(canReverse(entry({ source_type: "invoice", source_id: "inv-1" }))).toBe(false);
  });

  it("maps the form to the API body", () => {
    const values = entryFormSchema.parse({ type: "income", amount: "300", occurred_on: "2026-12-01", description: "" });
    expect(toEntryBody(values)).toEqual({ type: "income", amount: "300.00", occurred_on: "2026-12-01", description: null });
    expect(entryFormSchema.safeParse({ ...values, occurred_on: "2999-01-01" }).success).toBe(false);
  });
});
