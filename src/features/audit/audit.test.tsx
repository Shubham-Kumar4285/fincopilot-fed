import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Schema } from "@/shared/api/types";
import { workspaceHandlers } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { API, apiError, server } from "@/test/server";

import { describeEntry } from "./describe-entry";
import { AuditLogPage } from "./pages/AuditLogPage";

type Entry = Schema<"AuditLogResponse">;

const entry = (overrides: Partial<Entry>): Entry => ({
  id: crypto.randomUUID(),
  created_at: "2026-11-18T10:00:00Z",
  action: "org.created",
  resource_type: "organization",
  resource_id: "org-1",
  actor_user_id: "u-owner",
  actor_name: "Arjun Mehta",
  before_state: null,
  after_state: null,
  ip_address: null,
  user_agent: null,
  ...overrides,
});

const page = (items: Entry[], next_cursor: string | null = null) => HttpResponse.json({ items, next_cursor });

describe("AuditLogPage", () => {
  it("lists activity newest first in plain language", async () => {
    server.use(
      http.get(`${API}/orgs/current/audit-logs`, () =>
        page([
          entry({ action: "invite.cancelled", before_state: { email: "kavya@studio.in", role: "member" } }),
          entry({ action: "org.updated", before_state: { name: "Old" }, after_state: { name: "New" } }),
        ]),
      ),
      ...workspaceHandlers(),
    );
    renderWithProviders(<AuditLogPage />);

    const list = await screen.findByRole("list", { name: "Workspace activity" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Arjun Mehta cancelled the invite for kavya@studio.in");
    expect(rows[1]).toHaveTextContent("Arjun Mehta renamed the workspace from “Old” to “New”");
  });

  it("shows an empty state", async () => {
    server.use(http.get(`${API}/orgs/current/audit-logs`, () => page([])), ...workspaceHandlers());
    renderWithProviders(<AuditLogPage />);
    expect(await screen.findByText("No activity yet")).toBeInTheDocument();
  });

  it("shows the backend message and a retry when loading fails", async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/orgs/current/audit-logs`, () => {
        calls += 1;
        return calls === 1 ? apiError(500, "Something went wrong") : page([entry({})]);
      }),
      ...workspaceHandlers(),
    );
    renderWithProviders(<AuditLogPage />);

    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/created the workspace/)).toBeInTheDocument();
  });

  it("loads older activity with the cursor", async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get(`${API}/orgs/current/audit-logs`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        return cursor
          ? page([entry({ action: "org.created" })])
          : page([entry({ action: "org.restored" })], "cursor-2");
      }),
      ...workspaceHandlers(),
    );
    renderWithProviders(<AuditLogPage />);

    expect(await screen.findByText(/restored the workspace/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText(/created the workspace/)).toBeInTheDocument();
    expect(screen.getByText(/restored the workspace/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    expect(cursors).toEqual([null, "cursor-2"]);
  });

  it("keeps loaded activity when loading more fails", async () => {
    server.use(
      http.get(`${API}/orgs/current/audit-logs`, ({ request }) =>
        new URL(request.url).searchParams.get("cursor")
          ? apiError(500, "Something went wrong")
          : page([entry({ action: "org.restored" })], "cursor-2"),
      ),
      ...workspaceHandlers(),
    );
    renderWithProviders(<AuditLogPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Load more" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("More activity couldn't be loaded");
    expect(screen.getByText(/restored the workspace/)).toBeInTheDocument();
  });

  it("tells members it's for owners and admins, without calling the API", async () => {
    let called = false;
    server.use(
      http.get(`${API}/orgs/current/audit-logs`, () => {
        called = true;
        return page([]);
      }),
      ...workspaceHandlers({ role: "member" }),
    );
    renderWithProviders(<AuditLogPage />);

    expect(await screen.findByText("Only owners and admins can view the audit log")).toBeInTheDocument();
    expect(called).toBe(false);
  });
});

describe("describeEntry", () => {
  it.each([
    [entry({ action: "member.role_changed", before_state: { role: "member" }, after_state: { role: "admin" } }),
      "changed a member's role from member to admin"],
    [entry({ action: "invite.created", after_state: { email: "a@b.in", role: "admin" } }), "invited a@b.in as admin"],
    [entry({ action: "org.deleted", after_state: { deletion_reason: "account_deleted" } }),
      "deleted the workspace along with their account"],
    [entry({ action: "member.joined", after_state: { role: "member" } }), "joined as member"],
    [entry({ action: "something.new" }), "something.new"],
  ])("%#: describes %s", (input, expected) => {
    expect(describeEntry(input)).toBe(expected);
  });
});
