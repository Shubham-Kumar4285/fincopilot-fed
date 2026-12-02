import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Schema } from "@/shared/api/types";
import { renderWithProviders } from "@/test/render";
import { API, apiError, server } from "@/test/server";

import { ClientsPage } from "./pages/ClientsPage";
import { clientFormSchema } from "./schemas";

const NOW = "2026-12-01T10:00:00Z";
type Client = Schema<"ClientResponse">;

const client = (overrides: Partial<Client> = {}): Client => ({
  id: "cl-1",
  name: "Acme Pvt Ltd",
  email: "ap@acme.in",
  billing_address: "MG Road, Bengaluru",
  created_at: NOW,
  updated_at: NOW,
  ...overrides,
});

const page = (items: Client[]) => HttpResponse.json({ items, next_cursor: null });

describe("ClientsPage", () => {
  it("lists clients with their contact details", async () => {
    server.use(http.get(`${API}/clients`, () => page([client(), client({ id: "cl-2", name: "Globex", email: null, billing_address: null })])));
    renderWithProviders(<ClientsPage />);

    const rows = within(await screen.findByRole("list", { name: "Clients" })).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Acme Pvt Ltd");
    expect(rows[0]).toHaveTextContent("ap@acme.in · MG Road, Bengaluru");
    expect(rows[1]).toHaveTextContent("No contact details");
  });

  it("shows loading, then an empty state that adds a client", async () => {
    server.use(http.get(`${API}/clients`, () => page([])));
    renderWithProviders(<ClientsPage />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByText("No clients yet")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Add client" })[1] as HTMLElement);
    expect(screen.getByRole("dialog", { name: "New client" })).toBeInTheDocument();
  });

  it("shows the backend message and retries", async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/clients`, () => {
        calls += 1;
        return calls === 1 ? apiError(500, "Something broke") : page([client()]);
      }),
    );
    renderWithProviders(<ClientsPage />);
    expect(await screen.findByText("Something broke")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Acme Pvt Ltd")).toBeInTheDocument();
  });

  it("searches by name", async () => {
    const searches: (string | null)[] = [];
    server.use(
      http.get(`${API}/clients`, ({ request }) => {
        searches.push(new URL(request.url).searchParams.get("search"));
        return page([]);
      }),
    );
    renderWithProviders(<ClientsPage />);
    await screen.findByText("No clients yet");
    await userEvent.type(screen.getByRole("searchbox", { name: "Search clients" }), "acme{Enter}");
    expect(await screen.findByText("No matching clients")).toBeInTheDocument();
    expect(searches).toEqual([null, "acme"]);
  });

  it("validates, then adds a client with empty fields as null", async () => {
    let body: unknown;
    server.use(
      http.get(`${API}/clients`, () => page([])),
      http.post(`${API}/clients`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(client({ email: null, billing_address: null }), { status: 201 });
      }),
    );
    renderWithProviders(<ClientsPage />);
    await screen.findByText("No clients yet");
    await userEvent.click(screen.getAllByRole("button", { name: "Add client" })[0] as HTMLElement);
    const dialog = screen.getByRole("dialog", { name: "New client" });

    await userEvent.type(within(dialog).getByLabelText("Email (optional)"), "not-an-email");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add client" }));
    expect(within(dialog).getByText("Enter the client's name.")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter a valid email address.")).toBeInTheDocument();

    await userEvent.clear(within(dialog).getByLabelText("Email (optional)"));
    await userEvent.type(within(dialog).getByLabelText("Name"), "  Acme Pvt Ltd ");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add client" }));
    await waitFor(() => { expect(body).toEqual({ name: "Acme Pvt Ltd", email: null, billing_address: null }); });
  });

  it("maps a 422 onto the field", async () => {
    server.use(
      http.get(`${API}/clients`, () => page([])),
      http.post(`${API}/clients`, () =>
        apiError(422, "Validation error", {
          errors: [{ field: "body -> email", message: "value is not a valid email address", type: "value_error" }],
        }),
      ),
    );
    renderWithProviders(<ClientsPage />);
    await screen.findByText("No clients yet");
    await userEvent.click(screen.getAllByRole("button", { name: "Add client" })[0] as HTMLElement);
    const dialog = screen.getByRole("dialog", { name: "New client" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "Acme");
    await userEvent.type(within(dialog).getByLabelText("Email (optional)"), "ap@acme.local");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add client" }));
    expect(await within(dialog).findByText("value is not a valid email address")).toBeInTheDocument();
  });

  it("edits a client, clearing a field", async () => {
    let body: unknown;
    server.use(
      http.get(`${API}/clients`, () => page([client()])),
      http.patch(`${API}/clients/cl-1`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(client({ billing_address: null }));
      }),
    );
    renderWithProviders(<ClientsPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Edit Acme Pvt Ltd" }));
    const dialog = screen.getByRole("dialog", { name: "Edit client" });
    await userEvent.clear(within(dialog).getByLabelText("Billing address (optional)"));
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => { expect(body).toEqual({ name: "Acme Pvt Ltd", email: "ap@acme.in", billing_address: null }); });
  });

  it("form limits match the backend", () => {
    expect(clientFormSchema.safeParse({ name: "x".repeat(255), email: "", billing_address: "" }).success).toBe(true);
    expect(clientFormSchema.safeParse({ name: "x".repeat(256), email: "", billing_address: "" }).success).toBe(false);
    expect(clientFormSchema.safeParse({ name: "A", email: "", billing_address: "x".repeat(1001) }).success).toBe(false);
  });
});
