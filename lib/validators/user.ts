import { z } from "zod";
import { OFFICE_DEPARTMENTS } from "@/lib/constants";

const officeValues = OFFICE_DEPARTMENTS.map((o) => o.value) as [
  string,
  ...string[],
];

export const CreateUserSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Valid email is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    role: z.enum(["student", "office", "registrar"]),
    campus: z.string().min(1),
    studentId: z.string().optional(),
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
          message: "Student ID is required",
          path: ["studentId"],
        });
      }
      if (!data.course?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Course is required",
          path: ["course"],
        });
      }
      if (!data.year?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Year level is required",
          path: ["year"],
        });
      }
    }
  });
