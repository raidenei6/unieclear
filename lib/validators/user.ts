import { z } from "zod";
import { OFFICE_DEPARTMENTS } from "@/lib/constants";

const officeValues = OFFICE_DEPARTMENTS.map((o) => o.value) as [
  string,
  ...string[],
];

export const CreateUserSchema = z
  .object({
    name: z.string().optional(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    role: z.enum(["student", "office", "registrar"]),
    campus: z.string().min(1),
    studentId: z.string().optional(),
    ismisId: z.string().optional(),
    college: z.string().optional(),
    course: z.string().optional(),
    year: z.string().optional(),
    office: z.preprocess(
      (val) => (val === "" || val === null || val === undefined ? undefined : val),
      z.enum(officeValues).optional()
    ),
  })
  .superRefine((data, ctx) => {
    if (data.role === "office" && !data.office) {
      ctx.addIssue({
        code: "custom",
        message: "Office is required for Office Staff",
        path: ["office"],
      });
    }
    if (data.role === "student") {
      if (!data.studentId?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "School ID is required",
          path: ["studentId"],
        });
      } else if (!/^\d{6,10}$/.test(data.studentId.trim())) {
        ctx.addIssue({
          code: "custom",
          message: "School ID must be a 6–10 digit number (e.g., 527190)",
          path: ["studentId"],
        });
      }
    }
    if (data.role === "office" || data.role === "registrar") {
      if (!data.name?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Name is required",
          path: ["name"],
        });
      }
      if (!data.ismisId?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "ISMIS ID is required",
          path: ["ismisId"],
        });
      } else if (!/^\d{6,10}$/.test(data.ismisId.trim())) {
        ctx.addIssue({
          code: "custom",
          message: "ISMIS ID must be a 6–10 digit number (e.g., 123456)",
          path: ["ismisId"],
        });
      }
    }
  });
