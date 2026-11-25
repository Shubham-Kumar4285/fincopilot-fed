/**
 * Files API: get a presigned upload, send the bytes straight to storage, confirm.
 * Backend: backend/app/modules/files/api.py. The API never sees the file bytes.
 */

import { useMutation } from "@tanstack/react-query";

import { api, uploadToStorage } from "@/shared/api/client";
import type { Schema } from "@/shared/api/types";

import type { UploadFileInput } from "./schemas";

export type StoredFile = Schema<"FileResponse">;
type UploadUrlResponse = Schema<"FileUploadResponse">;
type UploadUrlRequest = Schema<"FileUploadRequest">;

const createUploadUrl = (body: UploadUrlRequest) => api.post<UploadUrlResponse>("/files/upload-url", body);

/** 409 until the bytes arrived; 422 (`details.code = "file_rejected"`) when they aren't what was declared. */
const confirmUpload = (fileId: string) => api.post<StoredFile>(`/files/${encodeURIComponent(fileId)}/confirm`);

export interface UploadFileVariables extends UploadFileInput {
  /** 0..1 while the bytes go to storage. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** Register → upload directly to storage → confirm. Resolves with the verified (`uploaded`) file. */
export function useUploadFileMutation() {
  return useMutation({
    mutationFn: async ({ file, contentType, onProgress, signal }: UploadFileVariables) => {
      const { file: registered, upload } = await createUploadUrl({
        filename: file.name,
        content_type: contentType,
        size_bytes: file.size,
        purpose: "document",
      });
      await uploadToStorage(upload, file, { onProgress, signal });
      return confirmUpload(registered.id);
    },
  });
}
