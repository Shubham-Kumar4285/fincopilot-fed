import type { z } from "zod";

/**
 * First error message per field from a failed Zod parse: `{ email: "Enter a valid email address." }`.
 * Nested fields are keyed by their dotted path: `{ "line_items.0.unit_price": "..." }`.
 */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.map(String).join(".");
    if (field && !(field in result)) result[field] = issue.message;
  }
  return result;
}
