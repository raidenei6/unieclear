import { z } from "zod";
import { isBisuStudentEmail, normalizeBisuStudentEmail } from "@/lib/validators/bisu-email";

export const CreateUserSchema = z
  .object({
    name: z.string().optional(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    password: z.string().optional(),
    email: z.string().optional(),
    role: z.enum(["student", "office", "registrar", "sds_admin", "sao_admin", "guard", "accreditation_admin", "mis_director", "alumni_director", "pio", "paragon", "research_director", "extension", "innovation"]),
    campus: z.string().min(1),
    studentId: z.string().optional(),
    ismisId: z.string().optional(),
    college: z.string().optional(),
    course: z.string().optional(),
    year: z.string().optional(),
    // Office key is dynamic (campus offices live in the DB now), so accept any
    // non-empty string here; the "required for Office Staff" rule is below.
    office: z.preprocess(
      (val) => (val === "" || val === null || val === undefined ? undefined : val),
      z.string().min(1).optional()
    ),
    departmentId: z.number().optional(),
    rank: z.string().optional(),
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
      const email = data.email?.trim() ?? "";
      if (!email) {
        ctx.addIssue({
          code: "custom",
          message: "BISU email is required",
          path: ["email"],
        });
      } else if (!isBisuStudentEmail(email)) {
        ctx.addIssue({
          code: "custom",
          message: "Use your official BISU email (e.g., firstname.lastname@bisu.edu.ph)",
          path: ["email"],
        });
      }
    }
    if (data.role === "office" || data.role === "registrar" ||
        data.role === "sds_admin" || data.role === "sao_admin" ||
        data.role === "guard" || data.role === "accreditation_admin" ||
        data.role === "mis_director" || data.role === "alumni_director" ||
        data.role === "pio" || data.role === "paragon" ||
        data.role === "research_director" || data.role === "extension" ||
        data.role === "innovation") {
      if (!data.firstName?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "First name is required",
          path: ["firstName"],
        });
      }
      if (!data.lastName?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Last name is required",
          path: ["lastName"],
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
      if (!data.password?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Password is required",
          path: ["password"],
        });
      } else if (data.password.trim().length < 8) {
        ctx.addIssue({
          code: "custom",
          message: "Password must be at least 8 characters",
          path: ["password"],
        });
      }
    }
  })
  .transform((data) => {
    const firstName = data.firstName?.trim();
    const lastName = data.lastName?.trim();
    const staffName =
      data.role === "office" || data.role === "registrar" ||
      data.role === "sds_admin" || data.role === "sao_admin" ||
      data.role === "guard" || data.role === "accreditation_admin" ||
      data.role === "mis_director" || data.role === "alumni_director" ||
      data.role === "pio" || data.role === "paragon" ||
      data.role === "research_director" || data.role === "extension" ||
      data.role === "innovation"
        ? [firstName, lastName].filter(Boolean).join(" ")
        : data.name?.trim();

    return {
      ...data,
      email: data.email ? normalizeBisuStudentEmail(data.email) : undefined,
      password: data.password?.trim() || undefined,
      studentId: data.studentId?.trim(),
      ismisId: data.ismisId?.trim(),
      firstName,
      lastName,
      name: staffName,
    };
  });
