import { z } from "zod";
import { SEMESTERS } from "@/lib/constants";

const semesterValues = [...SEMESTERS] as [string, ...string[]];

const schoolYearField = z
  .string()
  .min(1, "School year is required")
  .regex(/^\d{4}-\d{4}$/, "Use format YYYY-YYYY (e.g., 2024-2025)");

export const CreateClearanceSchema = z.object({
  schoolYear: schoolYearField,
  semester: z.enum(semesterValues),
  campus: z.string().min(1, "Campus is required"),
});

export const UpdateClearanceSchema = z.object({
  id: z.number().int().positive(),
  schoolYear: schoolYearField,
  semester: z.enum(semesterValues),
  campus: z.string().min(1, "Campus is required"),
});
