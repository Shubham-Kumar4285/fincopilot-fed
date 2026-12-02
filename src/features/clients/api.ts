/**
 * Clients API: the people and companies a workspace invoices.
 * Backend: backend/app/modules/clients/api.py.
 */

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/shared/api/client";
import type { Schema } from "@/shared/api/types";

import type { ClientFormValues } from "./schemas";

export type Client = Schema<"ClientResponse">;
type ClientPage = Schema<"ClientListResponse">;
type ClientCreate = Schema<"ClientCreate">;
type ClientUpdate = Schema<"ClientUpdate">;

const PAGE_SIZE = 50;
/** The invoice form's client picker loads one page this big (the backend maximum). */
const OPTIONS_LIMIT = 200;

// ---------------------------------------------------------------- requests

const listClients = (cursor: string | undefined, search: string, limit = PAGE_SIZE) => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  if (search) params.set("search", search);
  return api.get<ClientPage>(`/clients?${params.toString()}`);
};

const clientUrl = (id: string) => `/clients/${encodeURIComponent(id)}`;

const createClient = (body: ClientCreate) => api.post<Client>("/clients", body);
const updateClient = ({ id, body }: { id: string; body: ClientUpdate }) => api.patch<Client>(clientUrl(id), body);

// ---------------------------------------------------------------- mappers (form -> API)

/** Empty optional fields become null, so editing can clear them. */
export function toClientBody(values: ClientFormValues): ClientCreate {
  return {
    name: values.name,
    email: values.email === "" ? null : values.email,
    billing_address: values.billing_address === "" ? null : values.billing_address,
  };
}

// ---------------------------------------------------------------- keys + hooks

export const clientsKeys = {
  all: ["clients"] as const,
  lists: ["clients", "list"] as const,
  list: (search: string) => ["clients", "list", { search }] as const,
  options: ["clients", "list", "options"] as const,
};

export function useClientsQuery(search: string) {
  return useInfiniteQuery({
    queryKey: clientsKeys.list(search),
    queryFn: ({ pageParam }) => listClients(pageParam, search),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

/** Clients for a picker (first 200, alphabetical). */
export function useClientOptionsQuery() {
  return useQuery({
    queryKey: clientsKeys.options,
    queryFn: async () => (await listClients(undefined, "", OPTIONS_LIMIT)).items,
  });
}

export function useCreateClientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createClient,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: clientsKeys.lists }),
  });
}

export function useUpdateClientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateClient,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: clientsKeys.lists }),
  });
}
