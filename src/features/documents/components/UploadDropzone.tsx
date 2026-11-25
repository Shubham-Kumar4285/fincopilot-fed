import { CheckCircle2, CircleAlert, FileUp, LoaderCircle, X } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";

import { ACCEPTED_FILE_TYPES } from "@/features/files";
import { documentPath } from "@/shared/config/paths";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/Button";

import type { UploadItem } from "../use-upload-queue";
import { useUploadQueue } from "../use-upload-queue";

const STATUS_TEXT: Record<UploadItem["state"], string> = {
  invalid: "",
  uploading: "Uploading",
  verifying: "Checking the file…",
  queued: "Added. Reading it now",
  error: "",
};

/** Drop or pick invoices/receipts; each one is uploaded, verified and queued for reading. */
export function UploadDropzone() {
  const { items, addFiles, dismiss } = useUploadQueue();
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <section className="rounded-card border border-line bg-surface" aria-label="Upload documents">
      <div
        className={cn(
          "m-3 flex flex-col items-center gap-2 rounded-card border-2 border-dashed px-6 py-8 text-center transition-colors motion-reduce:transition-none",
          isDragging ? "border-accent bg-success-soft" : "border-line-strong",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => {
          setIsDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          addFiles(event.dataTransfer.files);
        }}
      >
        <span className="grid size-11 place-items-center rounded-full bg-muted text-secondary" aria-hidden>
          <FileUp size={20} />
        </span>
        <strong className="text-sm">Drop invoices or receipts here</strong>
        <p className="text-[13px] text-secondary">PDF, JPG, PNG or WebP, up to 10 MB each. Phone photos are fine.</p>
        <Button className="mt-2" onClick={() => inputRef.current?.click()}>
          Choose files
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_TYPES}
          className="sr-only"
          aria-label="Choose files to upload"
          onChange={(event) => {
            if (event.target.files) addFiles(event.target.files);
            event.target.value = ""; // allow picking the same file again
          }}
        />
      </div>

      {items.length > 0 && (
        <ul className="border-t border-line" aria-label="Uploads">
          {items.map((item) => (
            <UploadRow key={item.key} item={item} onDismiss={() => { dismiss(item.key); }} />
          ))}
        </ul>
      )}
    </section>
  );
}

function UploadRow({ item, onDismiss }: { item: UploadItem; onDismiss: () => void }) {
  const isFailed = item.state === "invalid" || item.state === "error";
  const isBusy = item.state === "uploading" || item.state === "verifying";
  const percent = Math.round(item.progress * 100);

  return (
    <li className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
      <span className={cn("shrink-0", isFailed ? "text-danger" : item.state === "queued" ? "text-accent" : "text-secondary")} aria-hidden>
        {isFailed && <CircleAlert size={18} />}
        {isBusy && <LoaderCircle className="animate-spin-fast motion-reduce:animate-none" size={18} />}
        {item.state === "queued" && <CheckCircle2 size={18} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium">{item.name}</p>
        {isFailed ? (
          <p className="text-xs text-danger" role="alert">{item.error}</p>
        ) : (
          <p className="text-xs text-secondary">
            {STATUS_TEXT[item.state]}
            {item.state === "uploading" && ` ${percent}%`}
          </p>
        )}
        {item.state === "uploading" && (
          <span
            className="mt-1.5 block h-1 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-label={`Uploading ${item.name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <i className="block h-full bg-accent transition-[width] motion-reduce:transition-none" style={{ width: `${percent}%` }} />
          </span>
        )}
      </div>
      {item.state === "queued" && item.documentId && (
        <Link to={documentPath(item.documentId)} className="text-xs font-semibold text-accent-hover hover:underline">
          Open
        </Link>
      )}
      {!isBusy && (
        <button type="button" className="grid size-7 place-items-center rounded-control text-secondary hover:bg-muted hover:text-text" aria-label={`Dismiss ${item.name}`} onClick={onDismiss}>
          <X size={14} aria-hidden />
        </button>
      )}
    </li>
  );
}
