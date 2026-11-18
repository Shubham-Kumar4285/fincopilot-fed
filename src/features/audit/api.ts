/**
 * Audit API: the current workspace's activity history (owner/admin only).
 * Backend: backend/app/modules/audit/api.py. Newest first, paged with an opaque cursor.
 */

import { useInfiniteQuery } from "@tanstack/react-query";

import { api } from "@/shared/api/client";
import type { Schema } from "@/shared/api/types";

export type AuditLogEntry = Schema<"AuditLogResponse">;
type AuditLogPage = Schema<"AuditLogListResponse">;

/** Matches the page size most people scan; the backend caps it at 100. */
const PAGE_SIZE = 25;

const getAuditLogs = (cursor: string | undefined) => {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor) params.set("cursor", cursor);
  return api.get<AuditLogPage>(`/orgs/current/audit-logs?${params.toString()}`);
};

export const auditKeys = {
  all: ["audit"] as const,
  list: ["audit", "list"] as const,
};

/** Owner/admin only (members get 403): render it only after checking the role. */
export function useAuditLogsQuery() {
  return useInfiniteQuery({
    queryKey: auditKeys.list,
    queryFn: ({ pageParam }) => getAuditLogs(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}
