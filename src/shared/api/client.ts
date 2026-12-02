/**
 * The one HTTP client. Features call `api.*`; nothing else calls fetch.
 *
 * - Prefixes `env.VITE_API_URL`, sends cookies (refresh token is httpOnly).
 * - Attaches `Authorization` from the token store and `X-Org-Id` when an org is active.
 * - On 401: one shared refresh, then retries the original request exactly once.
 * - Normalizes every failure (including network errors) into ApiError.
 */

import { env } from "@/shared/config/env";

import { ApiError, parseErrorResponse } from "./errors";
import { tokenStore } from "./token-store";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  /** Don't attach the access token (login, signup). */
  skipAuth?: boolean;
  /** Don't attempt a refresh on 401 (auth endpoints themselves). */
  skipRefresh?: boolean;
  /** Sent as `Idempotency-Key`: a retried request with the same key is applied only once by the server. */
  idempotencyKey?: string;
  signal?: AbortSignal;
}

/** Why the user is being sent to the login page (shown there as a message). */
export type SessionEndReason = "expired" | "signed_out" | "account_deleted";

interface ClientConfig {
  /** Called when the session ends: refresh rejected, or a feature ended it. The app navigates to login. */
  onSessionExpired: (reason: SessionEndReason) => void;
}

let config: ClientConfig = { onSessionExpired: () => undefined };
let activeOrgId: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function configureClient(next: ClientConfig): void {
  config = next;
}

export function setActiveOrgId(orgId: string | null): void {
  activeOrgId = orgId;
}

async function send(method: Method, path: string, body: unknown, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = tokenStore.get();
  if (token && !opts.skipAuth) headers.Authorization = `Bearer ${token}`;
  if (activeOrgId) headers["X-Org-Id"] = activeOrgId;
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;

  try {
    return await fetch(`${env.VITE_API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
      signal: opts.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }
}

/**
 * Single-flight refresh: concurrent 401s share one request.
 * Resolves `true` (new token) or `false` (refresh cookie rejected: the session is over).
 * Throws ApiError when the server couldn't answer (offline, 429 rate limit, 5xx): the session
 * may still be valid, so callers must not log the user out for that.
 */
export function refreshSession(): Promise<boolean> {
  refreshPromise ??= (async () => {
    try {
      const response = await send("POST", "/auth/refresh", undefined, { skipAuth: true });
      if (response.status === 401 || response.status === 403) {
        tokenStore.clear();
        return false;
      }
      if (!response.ok) throw await parseErrorResponse(response);
      const data = (await response.json()) as { access_token?: unknown };
      if (typeof data.access_token !== "string") return false;
      tokenStore.set(data.access_token);
      return true;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function request<T>(method: Method, path: string, body: unknown, opts: RequestOptions = {}): Promise<T> {
  let response = await send(method, path, body, opts);

  if (response.status === 401 && !opts.skipRefresh) {
    if (await refreshSession()) {
      response = await send(method, path, body, opts);
    } else {
      config.onSessionExpired("expired");
    }
  }

  if (!response.ok) throw await parseErrorResponse(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>("GET", path, undefined, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>("POST", path, body, opts),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>("PUT", path, body, opts),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>("PATCH", path, body, opts),
  delete: <T = undefined>(path: string, body?: unknown, opts?: RequestOptions) => request<T>("DELETE", path, body, opts),
};

/**
 * End the local session after the server already did (this device signed out, account deleted):
 * forget the token and let the app clear its state and show the login page with `reason`.
 */
export function endSession(reason: SessionEndReason): void {
  tokenStore.clear();
  config.onSessionExpired(reason);
}

/** A presigned upload target from the API (`upload.url` + `upload.fields`). */
export interface StorageUploadTarget {
  url: string;
  fields: Record<string, string>;
}

export interface StorageUploadOptions {
  /** 0..1 as bytes go out. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/**
 * Upload a file straight from the browser to object storage with a presigned POST.
 * This is not our API: no Authorization/X-Org-Id headers and no cookies are sent; the signed form
 * fields are the authorization, and they pin the key, type and exact size. XHR (not fetch) because
 * fetch can't report upload progress.
 */
export function uploadToStorage(
  target: StorageUploadTarget,
  file: Blob,
  options: StorageUploadOptions = {},
): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(target.fields)) form.append(name, value);
    form.append("file", file); // must be the last field for S3-style POST policies

    const xhr = new XMLHttpRequest();
    xhr.open("POST", target.url);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) options.onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        options.onProgress?.(1);
        resolve();
      } else {
        reject(new ApiError("The file couldn't be uploaded. Try again.", xhr.status));
      }
    };
    xhr.onerror = () => {
      reject(new ApiError("Can't reach file storage. Check your connection and try again.", 0));
    };
    xhr.onabort = () => {
      reject(new DOMException("Upload cancelled", "AbortError"));
    };
    options.signal?.addEventListener("abort", () => {
      xhr.abort();
    }, { once: true });
    xhr.send(form);
  });
}
