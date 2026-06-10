import { z } from "zod";

export const LoginSchema = z.object({
  userId: z
    .string()
    .min(1, "ID is required")
    .refine(
      (value) => {
        const v = value.trim();
        // Allow admin IDs like SADMIN-00001 / CADMIN-10001, numeric IDs for
        // students/staff, and email addresses for super admins.
        return (
          /^\d{6,10}$/.test(v) ||
          /^[A-Za-z0-9-]+$/.test(v) ||
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
        );
      },
      { message: "Enter a valid ID." }
    ),
  password: z.string().min(1, "Password is required"),
});
