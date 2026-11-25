import { LoaderCircle } from "lucide-react";

import { Badge } from "@/shared/ui/Badge";

import type { DocumentItem } from "../api";
import { isWorking } from "../api";
import { statusBadge } from "../format";

export function DocumentStatusBadge({ doc }: { doc: Pick<DocumentItem, "status" | "needs_attention"> }) {
  const { tone, label } = statusBadge(doc);
  return (
    <Badge tone={tone}>
      {isWorking(doc.status) && <LoaderCircle className="animate-spin-fast motion-reduce:animate-none" size={12} aria-hidden />}
      {label}
    </Badge>
  );
}
