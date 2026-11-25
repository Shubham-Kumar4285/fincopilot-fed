import { Check, CircleAlert, TriangleAlert } from "lucide-react";

import { cn } from "@/shared/lib/cn";

import type { FieldStatus } from "../api";

const LOOK = {
  verified: { Icon: Check, label: "Verified", className: "text-success-text" },
  warning: { Icon: TriangleAlert, label: "Check", className: "text-warning-text" },
  missing: { Icon: CircleAlert, label: "Required", className: "text-danger-text" },
} as const;

/** Small label-row indicator: verified / check / required. Nothing for empty optional fields. */
export function FieldStatusChip({ status }: { status: FieldStatus | undefined }) {
  if (!status || status.status === "empty") return null;
  const { Icon, label, className } = LOOK[status.status];
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px] font-semibold", className)}>
      <Icon size={12} aria-hidden />
      {label}
    </span>
  );
}
