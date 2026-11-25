import { useState } from "react";

import { uploadFileSchema, useUploadFileMutation } from "@/features/files";
import { getErrorMessage } from "@/shared/api/errors";

import { useCreateDocumentMutation } from "./api";

export type UploadState = "invalid" | "uploading" | "verifying" | "queued" | "error";

export interface UploadItem {
  key: string;
  name: string;
  state: UploadState;
  progress: number;
  error?: string;
  documentId?: string;
}

/**
 * Files the user dropped this session and where each one is: uploading to storage → verified by
 * the API → document created (the worker takes it from there). Ephemeral UI state, not server data.
 */
export function useUploadQueue() {
  const [items, setItems] = useState<UploadItem[]>([]);
  const uploadFile = useUploadFileMutation();
  const createDocument = useCreateDocumentMutation();

  const update = (key: string, patch: Partial<UploadItem>) => {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const upload = async (key: string, file: File) => {
    const parsed = uploadFileSchema.safeParse(file);
    if (!parsed.success) {
      update(key, { state: "invalid", error: parsed.error.issues[0]?.message ?? "This file can't be uploaded." });
      return;
    }
    try {
      const stored = await uploadFile.mutateAsync({
        ...parsed.data,
        onProgress: (fraction) => {
          update(key, fraction < 1 ? { progress: fraction } : { progress: 1, state: "verifying" });
        },
      });
      const doc = await createDocument.mutateAsync(stored.id);
      update(key, { state: "queued", documentId: doc.id });
    } catch (error) {
      update(key, { state: "error", error: getErrorMessage(error, "The upload failed. Try again.") });
    }
  };

  const addFiles = (files: Iterable<File>) => {
    const added = [...files].map((file) => ({ file, key: crypto.randomUUID() }));
    setItems((current) => [
      ...added.map(({ file, key }) => ({ key, name: file.name, state: "uploading" as const, progress: 0 })),
      ...current,
    ]);
    // One at a time: keeps the browser responsive and the per-org upload rate limit comfortable.
    void added.reduce(
      (chain, { file, key }) => chain.then(() => upload(key, file)),
      Promise.resolve(),
    );
  };

  const dismiss = (key: string) => {
    setItems((current) => current.filter((item) => item.key !== key));
  };

  return { items, addFiles, dismiss };
}
