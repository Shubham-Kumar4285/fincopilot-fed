/**
 * Client-side checks on a chosen file. UX only: the backend re-checks the real type (magic bytes)
 * and size. Limits MUST equal backend/app/core/file_types.py and UPLOAD_MAX_BYTES.
 */
import { z } from "zod";

export const UPLOAD_CONTENT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type UploadContentType = (typeof UPLOAD_CONTENT_TYPES)[number];

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** For `<input type="file" accept=...>`. */
export const ACCEPTED_FILE_TYPES = UPLOAD_CONTENT_TYPES.join(",");

export const uploadFileSchema = z
  .instanceof(File)
  .refine((file) => file.size > 0, "This file is empty.")
  .refine((file) => file.size <= MAX_UPLOAD_BYTES, "Files can be up to 10 MB.")
  .transform((file, ctx) => {
    const contentType = UPLOAD_CONTENT_TYPES.find((type) => type === file.type);
    if (!contentType) {
      ctx.addIssue({ code: "custom", message: "Upload a PDF, JPG, PNG or WebP file." });
      return z.NEVER;
    }
    return { file, contentType };
  });
export type UploadFileInput = z.output<typeof uploadFileSchema>;
