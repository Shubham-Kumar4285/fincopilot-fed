import { describe, expect, it } from "vitest";
import { z } from "zod";

import { zodFieldErrors } from "./form";

describe("zodFieldErrors", () => {
  const schema = z.object({
    email: z.email("Enter a valid email address."),
    lines: z.array(z.object({ price: z.string().min(1, "Enter a price.") })).min(1, "Add a line."),
  });

  it("keys top-level fields by name and keeps the first message", () => {
    const result = schema.safeParse({ email: "nope", lines: [] });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(zodFieldErrors(result.error)).toEqual({ email: "Enter a valid email address.", lines: "Add a line." });
    }
  });

  it("keys nested fields by their dotted path", () => {
    const result = schema.safeParse({ email: "a@b.co", lines: [{ price: "1" }, { price: "" }] });
    expect(result.success).toBe(false);
    if (!result.success) expect(zodFieldErrors(result.error)).toEqual({ "lines.1.price": "Enter a price." });
  });
});
