import { z } from "zod";
import { SEMESTERS } from "@/lib/constants";

const semesterValues = [...SEMESTERS] as [string, ...string[]];

export const CreateClearanceSchema = z.object({
  schoolYear: z
    .string()
    .min(1, "School year is required")
    .regex(/^\d{4}-\d{4}$/, "Use format YYYY-YYYY (e.g., 2024-2025)"),
  semester: z.enum(semesterValues),
  campus: z.string().min(1, "Campus is required"),
});
