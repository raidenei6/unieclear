import { z } from "zod";
import { SEMESTERS } from "@/lib/constants";

const semesterValues = [...SEMESTERS] as [string, ...string[]];

const schoolYearField = z
  .string()
  .min(1, "School year is required")
  .regex(/^\d{4}-\d{4}$/, "Use format YYYY-YYYY (e.g., 2024-2025)");

const clearanceRoleField = z.object({
  officeKey: z.string().min(1, "Role key is required"),
  title: z.string().min(1, "Role title is required"),
  headName: z.string().optional(),
  designationId: z.number().optional(),
  countersignerIsmisIds: z.array(z.number()).optional(),
});

export const CreateClearanceSchema = z
  .object({
    schoolYear: schoolYearField,
    semester: z.enum(semesterValues),
    campus: z.string().min(1, "Campus is required"),
    clearanceType: z.string().min(1, "Clearance type is required"),
    roles: z.array(clearanceRoleField).min(1, "Add at least one role"),
    rosterSchoolYear: z.string().optional(), // Optional: use this roster period's school year for loading students
    rosterSemester: z.string().optional(), // Optional: use this roster period's semester for loading students
  })
  .superRefine((data, ctx) => {
    // Check for duplicate roles based on officeKey + designationId combination
    // This allows multiple roles in the same office with different designations
    const seen = new Set<string>();
    data.roles.forEach((role, index) => {
      const key = `${role.officeKey}-${role.designationId || ''}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate role "${role.title}". Each role can appear once per designation.`,
          path: ["roles", index, "officeKey"],
        });
      }
      seen.add(key);
    });
  });

export const UpdateClearanceSchema = z
  .object({
    id: z.number().int().positive(),
    schoolYear: schoolYearField,
    semester: z.enum(semesterValues),
    campus: z.string().min(1, "Campus is required"),
    clearanceType: z.string().min(1, "Clearance type is required"),
    roles: z.array(clearanceRoleField).min(1, "Add at least one role").optional(),
    rosterSchoolYear: z.string().optional(), // Optional: use this roster period's school year for loading students
    rosterSemester: z.string().optional(), // Optional: use this roster period's semester for loading students
  })
  .superRefine((data, ctx) => {
    // Check for duplicate roles based on officeKey + designationId combination
    // This allows multiple roles in the same office with different designations
    if (data.roles) {
      const seen = new Set<string>();
      data.roles.forEach((role, index) => {
        const key = `${role.officeKey}-${role.designationId || ''}`;
        if (seen.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Duplicate role "${role.title}". Each role can appear once per designation.`,
            path: ["roles", index, "officeKey"],
          });
        }
        seen.add(key);
      });
    }
  });
