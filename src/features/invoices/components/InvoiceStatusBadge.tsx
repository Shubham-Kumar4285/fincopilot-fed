import { Badge } from "@/shared/ui/Badge";

import type { InvoiceStatus } from "../api";
import { statusBadge } from "../format";

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const { tone, label } = statusBadge(status);
  return <Badge tone={tone}>{label}</Badge>;
}
