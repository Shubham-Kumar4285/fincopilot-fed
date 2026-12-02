/**
 * Client form. Limits MUST equal backend/app/modules/clients/schemas.py (ClientCreate):
 * name 1–255, email (valid address), billing_address ≤ 1000.
 */
import { z } from "zod";

export const clientFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the client's name.").max(255, "Name can be up to 255 characters."),
  email: z.string().trim().pipe(z.union([z.literal(""), z.email("Enter a valid email address.")])),
  billing_address: z.string().trim().max(1000, "Address can be up to 1000 characters."),
});

export type ClientFormInput = z.input<typeof clientFormSchema>;
export type ClientFormValues = z.output<typeof clientFormSchema>;
