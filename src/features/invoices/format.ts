/** Display helpers that know about invoices (so they live in the feature, not shared/). */
import type { BadgeTone } from "@/shared/ui/Badge";

import type { InvoiceStatus } from "./api";

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  overdue: "Overdue",
  paid: "Paid",
  void: "Void",
};

const STATUS_TONES: Record<InvoiceStatus, BadgeTone> = {
  draft: "neutral",
  sent: "warning",
  overdue: "danger",
  paid: "success",
  void: "neutral",
};

export function statusBadge(status: InvoiceStatus): { tone: BadgeTone; label: string } {
  return { tone: STATUS_TONES[status], label: STATUS_LABELS[status] };
}

/** "18.00" → "18%", "12.50" → "12.5%". Only trims zeros; never parses the number. */
export function formatRate(rate: string): string {
  return `${rate.includes(".") ? rate.replace(/\.?0+$/, "") : rate}%`;
}

/** "2.000" → "2", "1.500" → "1.5". */
export function formatQuantity(quantity: string): string {
  return quantity.includes(".") ? quantity.replace(/\.?0+$/, "") : quantity;
}
