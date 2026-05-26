import { z } from "zod";

export const LoginSchema = z.object({
  userId: z
    .string()
    .min(1, "ID is required")
    .refine(
      (value) => {
        const v = value.trim();
        // Allow admin IDs like SADMIN-00001 / CADMIN-10001 and allow numeric IDs for students/staff.
        return /^\d{6,10}$/.test(v) || /^[A-Za-z0-9-]+$/.test(v);
      },
      { message: "Enter a valid ID." }
    ),
  password: z.string().min(1, "Password is required"),
});
