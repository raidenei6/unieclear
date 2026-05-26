import { z } from "zod";
import { CAMPUSES } from "@/lib/constants";

const campusValues = CAMPUSES.map((c) => c.value) as [string, ...string[]];

export const CreateCampusAdminSchema = z.object({
  adminId: z
    .string()
    .min(1, "Admin ID is required")
    .regex(/^[A-Za-z0-9-]+$/, "Admin ID may only contain letters, numbers, and hyphens"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  campus: z.enum(campusValues),
});
